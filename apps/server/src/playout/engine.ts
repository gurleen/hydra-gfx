import type { ChannelId, ChannelMeta, ChannelState } from "@hydra/protocol";
import { isPreviewChannel, PROGRAM_CHANNEL_ID } from "@hydra/protocol";
import type { ChannelsRepo } from "../repo/channels";
import { Channel, type PlayInput, type UpdateInput } from "./channel";

const SNAPSHOT_DEBOUNCE_MS = 1000;
const PREVIEW_GC_MS = 30_000;

interface Runtime {
  channel: Channel;
  persistent: boolean;
  snapshotTimer?: ReturnType<typeof setTimeout>;
  gcTimer?: ReturnType<typeof setTimeout>;
}

/** Serializes async work per key so bursts of commands apply in order (design doc §8). */
class KeyedQueue {
  private tails = new Map<string, Promise<unknown>>();

  run<T>(key: string, fn: () => T | Promise<T>): Promise<T> {
    const tail = this.tails.get(key) ?? Promise.resolve();
    const next = tail.then(fn, fn);
    this.tails.set(
      key,
      next.catch(() => {}),
    );
    return next;
  }
}

export class PlayoutEngine {
  private channels = new Map<string, Runtime>();
  private queue = new KeyedQueue();

  constructor(
    private readonly channelsRepo: ChannelsRepo,
    private readonly publish: (channelId: ChannelId, state: ChannelState) => void,
    private readonly hasChannelRenderers: (channelId: ChannelId) => boolean,
  ) {}

  /** Loads persistent channels + restores the program channel's last snapshot on boot. */
  async bootstrap(): Promise<void> {
    await this.channelsRepo.ensure(PROGRAM_CHANNEL_ID, "Program", true);
    const persisted = await this.channelsRepo.list();
    for (const meta of persisted) {
      const channel = new Channel(meta.id, (state) => this.onAutoTransition(meta.id, state));
      const snapshot = meta.persistent ? await this.channelsRepo.loadSnapshot(meta.id) : undefined;
      if (snapshot) channel.restore(snapshot);
      this.channels.set(meta.id, { channel, persistent: meta.persistent });
      if (snapshot) this.publish(meta.id, channel.getState());
    }
  }

  private getOrCreate(channelId: string): Runtime {
    let runtime = this.channels.get(channelId);
    if (!runtime) {
      const channel = new Channel(channelId as ChannelId, (state) => this.onAutoTransition(channelId as ChannelId, state));
      runtime = { channel, persistent: false };
      this.channels.set(channelId, runtime);
    }
    if (runtime.gcTimer) {
      clearTimeout(runtime.gcTimer);
      runtime.gcTimer = undefined;
    }
    return runtime;
  }

  private onAutoTransition(channelId: ChannelId, state: ChannelState): void {
    this.publish(channelId, state);
    this.maybeSnapshot(channelId);
  }

  private maybeSnapshot(channelId: string): void {
    const runtime = this.channels.get(channelId);
    if (!runtime?.persistent) return;
    if (runtime.snapshotTimer) return;
    runtime.snapshotTimer = setTimeout(() => {
      runtime.snapshotTimer = undefined;
      void this.channelsRepo.saveSnapshot(channelId, runtime.channel.getState());
    }, SNAPSHOT_DEBOUNCE_MS);
  }

  async play(channelId: string, input: PlayInput): Promise<ChannelState> {
    return this.queue.run(channelId, () => {
      const runtime = this.getOrCreate(channelId);
      const state = runtime.channel.play(input);
      this.publish(channelId as ChannelId, state);
      this.maybeSnapshot(channelId);
      return state;
    });
  }

  async update(channelId: string, input: UpdateInput): Promise<ChannelState> {
    return this.queue.run(channelId, () => {
      const runtime = this.getOrCreate(channelId);
      const state = runtime.channel.update(input);
      this.publish(channelId as ChannelId, state);
      this.maybeSnapshot(channelId);
      return state;
    });
  }

  async stop(channelId: string, layer: number): Promise<ChannelState> {
    return this.queue.run(channelId, () => {
      const runtime = this.getOrCreate(channelId);
      const state = runtime.channel.stop(layer, this.hasChannelRenderers(channelId as ChannelId));
      this.publish(channelId as ChannelId, state);
      this.maybeSnapshot(channelId);
      return state;
    });
  }

  async clear(channelId: string, hard: boolean): Promise<ChannelState> {
    return this.queue.run(channelId, () => {
      const runtime = this.getOrCreate(channelId);
      const state = runtime.channel.clear(hard);
      this.publish(channelId as ChannelId, state);
      this.maybeSnapshot(channelId);
      return state;
    });
  }

  async ackOutComplete(channelId: string, runId: string): Promise<void> {
    await this.queue.run(channelId, () => {
      const runtime = this.channels.get(channelId);
      if (!runtime) return;
      const state = runtime.channel.ackOutComplete(runId);
      this.publish(channelId as ChannelId, state);
      this.maybeSnapshot(channelId);
    });
  }

  async ensureChannel(channelId: string, name?: string): Promise<ChannelMeta> {
    const persistent = channelId === PROGRAM_CHANNEL_ID || !isPreviewChannel(channelId);
    const meta = await this.channelsRepo.ensure(channelId, name ?? channelId, persistent);
    this.getOrCreate(channelId).persistent = persistent;
    return meta;
  }

  /** Ensures a preview channel exists (ephemeral, never persisted) so a fresh subscriber gets an initial empty state. */
  ensureEphemeralChannel(channelId: string): ChannelState {
    return this.getOrCreate(channelId).channel.getState();
  }

  async listChannels(): Promise<ChannelMeta[]> {
    return this.channelsRepo.list();
  }

  getState(channelId: string): ChannelState | undefined {
    return this.channels.get(channelId)?.channel.getState();
  }

  /** Called by the WS hub 30s after a preview channel's last subscriber disconnects (design doc §8). */
  scheduleGc(channelId: string): void {
    const runtime = this.channels.get(channelId);
    if (!runtime || runtime.persistent) return;
    if (runtime.gcTimer) return;
    runtime.gcTimer = setTimeout(() => {
      this.channels.delete(channelId);
    }, PREVIEW_GC_MS);
  }

  cancelGc(channelId: string): void {
    const runtime = this.channels.get(channelId);
    if (runtime?.gcTimer) {
      clearTimeout(runtime.gcTimer);
      runtime.gcTimer = undefined;
    }
  }
}
