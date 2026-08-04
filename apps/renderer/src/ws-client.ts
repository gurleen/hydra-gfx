import type { ChannelId, ChannelState, ClientMessage, RunId, Topic } from "@hydra/protocol";
import { ServerMessage, TypedSocket, channelTopic, feedTopic } from "@hydra/protocol";

export type ConnectionStatus = "connecting" | "open" | "closed";

type FeedListener = (data: unknown) => void;

const RECONNECT_MIN_MS = 500;
const RECONNECT_MAX_MS = 8000;

/**
 * One WS connection for the whole renderer page: reconnects with capped
 * backoff, resubscribes from its own subscription list, and reconciles on
 * the snapshot each subscription immediately receives (design doc §9).
 */
export class RendererSocket {
  private socket: WebSocket | undefined;
  private typed: TypedSocket<ClientMessage, ServerMessage> | undefined;
  private reconnectDelay = RECONNECT_MIN_MS;
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  private subscribedTopics = new Set<string>();

  private channelListeners = new Map<string, Set<(state: ChannelState) => void>>();
  private channelSnapshots = new Map<string, ChannelState>();

  private feedListeners = new Map<string, Set<FeedListener>>();
  private feedSnapshots = new Map<string, unknown>();

  private statusListeners = new Set<(status: ConnectionStatus) => void>();
  private status: ConnectionStatus = "connecting";

  connect(): void {
    if (this.socket) return;
    this.open();
  }

  private open(): void {
    const proto = location.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(`${proto}//${location.host}/ws`);
    this.socket = ws;
    this.setStatus("connecting");

    ws.addEventListener("open", () => {
      this.reconnectDelay = RECONNECT_MIN_MS;
      this.setStatus("open");
      this.typed = new TypedSocket<ClientMessage, ServerMessage>(ws, ServerMessage);
      this.typed.send({ type: "hello", role: "renderer", clientId: crypto.randomUUID() });
      for (const topic of this.subscribedTopics) this.typed.send({ type: "subscribe", topic: topic as Topic });
    });

    ws.addEventListener("message", (event) => {
      const message = this.typed?.parse(event.data);
      if (!message) return;
      this.handleMessage(message);
    });

    ws.addEventListener("close", () => {
      this.socket = undefined;
      this.typed = undefined;
      this.setStatus("closed");
      this.scheduleReconnect();
    });

    ws.addEventListener("error", () => ws.close());
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = undefined;
      this.open();
    }, this.reconnectDelay);
    this.reconnectDelay = Math.min(this.reconnectDelay * 2, RECONNECT_MAX_MS);
  }

  private handleMessage(message: ServerMessage): void {
    if (message.type === "channelState") {
      this.channelSnapshots.set(message.state.channelId, message.state);
      for (const listener of this.channelListeners.get(message.state.channelId) ?? []) listener(message.state);
    } else if (message.type === "feedData") {
      this.feedSnapshots.set(message.feedId, message.data);
      for (const listener of this.feedListeners.get(message.feedId) ?? []) listener(message.data);
    }
  }

  private send(message: ClientMessage): void {
    this.typed?.send(message);
  }

  private setStatus(status: ConnectionStatus): void {
    this.status = status;
    for (const listener of this.statusListeners) listener(status);
  }

  getStatus(): ConnectionStatus {
    return this.status;
  }

  onStatusChange(listener: (status: ConnectionStatus) => void): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  subscribeChannel(channelId: string, onChange: (state: ChannelState) => void): () => void {
    let set = this.channelListeners.get(channelId);
    if (!set) {
      set = new Set();
      this.channelListeners.set(channelId, set);
    }
    set.add(onChange);
    const topic = channelTopic(channelId);
    if (!this.subscribedTopics.has(topic)) {
      this.subscribedTopics.add(topic);
      this.send({ type: "subscribe", topic });
    }
    return () => {
      set.delete(onChange);
      if (set.size === 0) {
        this.channelListeners.delete(channelId);
        this.subscribedTopics.delete(topic);
        this.send({ type: "unsubscribe", topic });
      }
    };
  }

  getChannelSnapshot(channelId: string): ChannelState | undefined {
    return this.channelSnapshots.get(channelId);
  }

  subscribeFeed(feedId: string, onChange: () => void): () => void {
    let set = this.feedListeners.get(feedId);
    if (!set) {
      set = new Set();
      this.feedListeners.set(feedId, set);
    }
    const wrapped = () => onChange();
    set.add(wrapped);
    const topic = feedTopic(feedId);
    if (!this.subscribedTopics.has(topic)) {
      this.subscribedTopics.add(topic);
      this.send({ type: "subscribe", topic });
    }
    return () => {
      set.delete(wrapped);
      if (set.size === 0) {
        this.feedListeners.delete(feedId);
        this.subscribedTopics.delete(topic);
        this.send({ type: "unsubscribe", topic });
      }
    };
  }

  getFeedSnapshot(feedId: string): unknown {
    return this.feedSnapshots.get(feedId);
  }

  signalOutComplete(channelId: string, runId: string): void {
    this.send({ type: "outComplete", channelId: channelId as ChannelId, runId: runId as RunId });
  }
}

export const rendererSocket = new RendererSocket();
