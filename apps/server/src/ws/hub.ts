import type { ChannelId, ChannelState, ClientRole, FeedId, ServerMessage } from "@hydra/protocol";
import { ClientMessage, TypedSocket, channelTopic, feedTopic, isPreviewChannel } from "@hydra/protocol";
import type { Server, ServerWebSocket, WebSocketHandler } from "bun";
import { nanoid } from "nanoid";
import type { FeedsService } from "../data/feeds-service";
import type { PlayoutEngine } from "../playout/engine";

export interface ConnData {
  clientId: string;
  role: ClientRole | "unknown";
  name?: string;
  subscriptions: Set<string>;
}

export interface ConnectionSummary {
  clientId: string;
  role: string;
  name?: string;
  subscriptions: string[];
}

const START_TIME = Date.now();
const SERVER_VERSION = "0.1.0";

export class Hub {
  private server: Server<ConnData> | undefined;
  private connections = new Map<ServerWebSocket<ConnData>, ConnData>();
  private topicRefCounts = new Map<string, number>();

  constructor(
    private readonly engine: PlayoutEngine,
    private readonly feeds: FeedsService,
  ) {}

  bindServer(server: Server<ConnData>): void {
    this.server = server;
  }

  broadcastChannelState(channelId: ChannelId, state: ChannelState): void {
    this.publishToTopic(channelTopic(channelId), { type: "channelState", state });
  }

  broadcastFeed(feedId: FeedId, data: unknown, rev: number): void {
    this.publishToTopic(feedTopic(feedId), { type: "feedData", feedId, data, rev });
  }

  /**
   * True if at least one renderer-role client is subscribed to this channel —
   * i.e. something is actually watching it and could run a layer's exit
   * animation and signal outComplete. Control panels (role `controller`) don't
   * count: they render nothing.
   */
  hasRendererOnChannel(channelId: ChannelId): boolean {
    const topic = channelTopic(channelId);
    for (const data of this.connections.values()) {
      if (data.role === "renderer" && data.subscriptions.has(topic)) return true;
    }
    return false;
  }

  private publishToTopic(topic: string, message: ServerMessage): void {
    this.server?.publish(topic, JSON.stringify(message));
  }

  listConnections(): ConnectionSummary[] {
    return [...this.connections.values()].map((c) => ({
      clientId: c.clientId,
      role: c.role,
      name: c.name,
      subscriptions: [...c.subscriptions],
    }));
  }

  get websocketHandlers(): WebSocketHandler<ConnData> {
    return {
      open: (ws) => {
        const data: ConnData = { clientId: nanoid(), role: "unknown", subscriptions: new Set() };
        this.connections.set(ws, data);
        const socket = this.typedSocket(ws);
        socket.send({ type: "serverInfo", version: SERVER_VERSION, startedAt: START_TIME });
      },
      message: (ws, raw) => this.handleMessage(ws, raw),
      close: (ws) => this.handleClose(ws),
    };
  }

  private typedSocket(ws: ServerWebSocket<ConnData>) {
    return new TypedSocket<ServerMessage, ClientMessage>(ws, ClientMessage, (msg, detail) =>
      console.warn(`[ws] ${msg}`, detail),
    );
  }

  private handleMessage(ws: ServerWebSocket<ConnData>, raw: string | Buffer<ArrayBuffer>): void {
    const socket = this.typedSocket(ws);
    const message = socket.parse(typeof raw === "string" ? raw : new Uint8Array(raw));
    if (!message) return;
    const data = this.connections.get(ws);
    if (!data) return;

    switch (message.type) {
      case "hello": {
        data.role = message.role;
        data.name = message.name;
        break;
      }
      case "subscribe": {
        this.subscribe(ws, data, message.topic);
        break;
      }
      case "unsubscribe": {
        this.unsubscribe(ws, data, message.topic);
        break;
      }
      case "outComplete": {
        void this.engine.ackOutComplete(message.channelId, message.runId);
        break;
      }
      case "publishFeed": {
        void this.feeds.publishFeed(message.feedId, message.data);
        break;
      }
    }
  }

  private subscribe(ws: ServerWebSocket<ConnData>, data: ConnData, topic: string): void {
    if (data.subscriptions.has(topic)) return;
    data.subscriptions.add(topic);
    ws.subscribe(topic);
    this.topicRefCounts.set(topic, (this.topicRefCounts.get(topic) ?? 0) + 1);

    const socket = this.typedSocket(ws);
    if (topic.startsWith("channel:")) {
      const channelId = topic.slice("channel:".length);
      this.engine.cancelGc(channelId);
      const state = this.engine.getState(channelId) ?? this.engine.ensureEphemeralChannel(channelId);
      socket.send({ type: "channelState", state });
    } else if (topic.startsWith("feed:")) {
      const feedId = topic.slice("feed:".length);
      const feed = this.feeds.get(feedId);
      if (feed) socket.send({ type: "feedData", feedId: feed.feedId, data: feed.data, rev: feed.rev });
    }
  }

  private unsubscribe(ws: ServerWebSocket<ConnData>, data: ConnData, topic: string): void {
    if (!data.subscriptions.has(topic)) return;
    data.subscriptions.delete(topic);
    ws.unsubscribe(topic);
    this.decrementTopicRef(topic);
  }

  private handleClose(ws: ServerWebSocket<ConnData>): void {
    const data = this.connections.get(ws);
    if (data) {
      for (const topic of data.subscriptions) this.decrementTopicRef(topic);
    }
    this.connections.delete(ws);
  }

  private decrementTopicRef(topic: string): void {
    const next = (this.topicRefCounts.get(topic) ?? 1) - 1;
    if (next <= 0) {
      this.topicRefCounts.delete(topic);
      if (topic.startsWith("channel:")) {
        const channelId = topic.slice("channel:".length);
        if (isPreviewChannel(channelId)) this.engine.scheduleGc(channelId);
      }
    } else {
      this.topicRefCounts.set(topic, next);
    }
  }
}
