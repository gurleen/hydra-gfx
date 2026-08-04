import type { ChannelState, ClientMessage, Topic } from "@hydra/protocol";
import { ServerMessage, TypedSocket, channelTopic } from "@hydra/protocol";

export type ConnectionStatus = "connecting" | "open" | "closed";

const RECONNECT_MIN_MS = 500;
const RECONNECT_MAX_MS = 8000;

/**
 * The control panel's own WS connection — used to derive on-air badges (by
 * matching `itemId` provenance in channel state) and connection status. Not
 * used for preview: the preview pane is a real renderer in an iframe, with
 * its own WS connection — true WYSIWYG (design doc §2.1/§13).
 */
class ControlSocket {
  private socket: WebSocket | undefined;
  private typed: TypedSocket<ClientMessage, ServerMessage> | undefined;
  private reconnectDelay = RECONNECT_MIN_MS;
  private reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  private subscribedTopics = new Set<string>();

  private channelListeners = new Map<string, Set<(state: ChannelState) => void>>();
  private channelSnapshots = new Map<string, ChannelState>();

  private statusListeners = new Set<(status: ConnectionStatus) => void>();
  private status: ConnectionStatus = "connecting";
  private connected = false;

  connect(): void {
    if (this.socket || this.connected) return;
    this.connected = true;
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
      this.typed.send({ type: "hello", role: "controller", clientId: crypto.randomUUID() });
      for (const topic of this.subscribedTopics) this.typed.send({ type: "subscribe", topic: topic as Topic });
    });

    ws.addEventListener("message", (event) => {
      const message = this.typed?.parse(event.data);
      if (message?.type === "channelState") {
        this.channelSnapshots.set(message.state.channelId, message.state);
        for (const listener of this.channelListeners.get(message.state.channelId) ?? []) listener(message.state);
      }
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
      this.typed?.send({ type: "subscribe", topic });
    }
    return () => {
      set.delete(onChange);
      if (set.size === 0) {
        this.channelListeners.delete(channelId);
        this.subscribedTopics.delete(topic);
        this.typed?.send({ type: "unsubscribe", topic });
      }
    };
  }

  getChannelSnapshot(channelId: string): ChannelState | undefined {
    return this.channelSnapshots.get(channelId);
  }
}

export const controlSocket = new ControlSocket();
