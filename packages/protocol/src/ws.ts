import { z } from "zod";
import { ChannelId, FeedId, RunId } from "./domain/ids";
import { ChannelState } from "./domain/playout";

/**
 * A subscription topic. "channel:<channelId>" or "feed:<feedId>" — kept as a
 * plain branded string rather than a discriminated union so Bun's native
 * `ws.subscribe(topic)` / `server.publish(topic, msg)` pub/sub can use it
 * directly as the topic key.
 */
export const Topic = z.string().brand("Topic");
export type Topic = z.output<typeof Topic>;

export function channelTopic(channelId: ChannelId | string): Topic {
  return `channel:${channelId}` as Topic;
}

export function feedTopic(feedId: FeedId | string): Topic {
  return `feed:${feedId}` as Topic;
}

export const ClientRole = z.enum(["renderer", "controller", "external"]);
export type ClientRole = z.output<typeof ClientRole>;

export const ClientMessage = z.discriminatedUnion("type", [
  z.object({ type: z.literal("subscribe"), topic: Topic }),
  z.object({ type: z.literal("unsubscribe"), topic: Topic }),
  z.object({ type: z.literal("outComplete"), channelId: ChannelId, runId: RunId }),
  z.object({
    type: z.literal("hello"),
    role: ClientRole,
    clientId: z.string(),
    name: z.string().optional(),
  }),
  z.object({ type: z.literal("publishFeed"), feedId: FeedId, data: z.unknown() }),
]);
export type ClientMessage = z.output<typeof ClientMessage>;

export const ServerMessage = z.discriminatedUnion("type", [
  z.object({ type: z.literal("channelState"), state: ChannelState }), // full state, always
  z.object({ type: z.literal("feedData"), feedId: FeedId, data: z.unknown(), rev: z.number() }),
  z.object({ type: z.literal("serverInfo"), version: z.string(), startedAt: z.number() }),
  z.object({ type: z.literal("error"), message: z.string() }),
]);
export type ServerMessage = z.output<typeof ServerMessage>;

/**
 * Thin typed wrapper over a raw WebSocket-like object. Both ends parse with
 * the same schemas so a malformed/unknown message is logged and dropped
 * rather than crashing either side. See design doc §9 / §15.
 */
export interface RawSocketLike {
  send(data: string): void;
}

export class TypedSocket<Send extends { type: string }, Recv extends { type: string }> {
  constructor(
    private readonly socket: RawSocketLike,
    private readonly recvSchema: z.ZodType<Recv>,
    private readonly onLog?: (msg: string, data?: unknown) => void,
  ) {}

  send(message: Send): void {
    this.socket.send(JSON.stringify(message));
  }

  parse(raw: string | ArrayBuffer | Uint8Array): Recv | undefined {
    let json: unknown;
    try {
      const text = typeof raw === "string" ? raw : new TextDecoder().decode(raw);
      json = JSON.parse(text);
    } catch {
      this.onLog?.("dropped non-JSON WS message");
      return undefined;
    }
    const result = this.recvSchema.safeParse(json);
    if (!result.success) {
      this.onLog?.("dropped invalid WS message", result.error.issues);
      return undefined;
    }
    return result.data;
  }
}

export type ServerSocket = TypedSocket<ServerMessage, ClientMessage>;
export type ClientSocket = TypedSocket<ClientMessage, ServerMessage>;
