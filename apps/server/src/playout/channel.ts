import type { ChannelId, ChannelState, LayerState, RunId } from "@hydra/protocol";
import { nanoid } from "nanoid";
import { getManifest, parseProps, requireManifest } from "../templates/registry";

/** Used when a manifest doesn't declare `inDurationMs`, so reconnects still never replay an intro — see §16. */
const DEFAULT_IN_DURATION_MS = 600;

export interface PlayInput {
  templateId: string;
  props: Record<string, unknown>;
  layer?: number;
  itemId: string | null;
}

export interface UpdateInput {
  layer: number;
  props: Record<string, unknown>;
  mode: "merge" | "replace";
}

/**
 * In-memory, single-writer playout state for one channel. All mutation
 * methods are synchronous; the engine serializes calls per channel (design
 * doc §8). Every mutation bumps `rev` and returns the new state so the
 * caller can broadcast + snapshot it.
 */
export class Channel {
  private layers = new Map<number, LayerState>();
  private rev = 0;
  private inTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private outTimers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(
    public readonly channelId: ChannelId,
    private readonly onPhaseAutoTransition: (state: ChannelState) => void,
  ) {}

  getState(): ChannelState {
    const layers: Record<string, LayerState> = {};
    for (const [layer, state] of this.layers) layers[String(layer)] = state;
    return { channelId: this.channelId, layers, rev: this.rev };
  }

  /** Restores a channel from a persisted snapshot (server restart). All layers come back `on` — see §16. */
  restore(state: ChannelState): void {
    this.layers.clear();
    for (const [key, layerState] of Object.entries(state.layers)) {
      this.layers.set(Number(key), { ...layerState, phase: layerState.phase === "out" ? "out" : "on" });
    }
    this.rev = state.rev;
  }

  play(input: PlayInput): ChannelState {
    const manifest = requireManifest(input.templateId);
    const layer = input.layer ?? manifest.defaultLayer;
    const props = parseProps(input.templateId, input.props);
    const runId = nanoid() as RunId;

    this.clearTimersForLayer(layer);

    this.layers.set(layer, {
      runId,
      templateId: manifest.id,
      props,
      phase: "in",
      itemId: input.itemId as LayerState["itemId"],
      startedAt: Date.now(),
    });
    this.bump();

    const inDuration = manifest.inDurationMs ?? DEFAULT_IN_DURATION_MS;
    const timer = setTimeout(() => {
      const current = this.layers.get(layer);
      if (!current || current.runId !== runId || current.phase !== "in") return;
      this.layers.set(layer, { ...current, phase: "on" });
      this.bump();
      this.onPhaseAutoTransition(this.getState());
    }, inDuration);
    this.inTimers.set(runId, timer);

    return this.getState();
  }

  update(input: UpdateInput): ChannelState {
    const current = this.layers.get(input.layer);
    if (!current) throw new Error(`Channel "${this.channelId}" has no run on layer ${input.layer}`);

    const nextProps = input.mode === "replace" ? input.props : { ...current.props, ...input.props };
    const validated = parseProps(current.templateId, nextProps);

    this.layers.set(input.layer, { ...current, props: validated });
    this.bump();
    return this.getState();
  }

  stop(layer: number, runOutAnimation = true): ChannelState {
    const current = this.layers.get(layer);
    if (!current) throw new Error(`Channel "${this.channelId}" has no run on layer ${layer}`);
    if (current.phase === "out") return this.getState();

    // With no renderer subscribed to this channel there is nobody to run the
    // exit animation or signal outComplete — remove immediately instead of
    // parking the layer in `out` for the whole outTimeoutMs. The out-timeout
    // fallback only exists for a connected-but-wedged renderer (§6.3/§16).
    if (!runOutAnimation) {
      this.forceRemove(layer, current.runId);
      return this.getState();
    }

    this.layers.set(layer, { ...current, phase: "out" });
    this.bump();

    const manifest = getManifest(current.templateId);
    const timeoutMs = manifest?.outTimeoutMs ?? 2000;
    const timer = setTimeout(() => {
      this.forceRemove(layer, current.runId);
    }, timeoutMs);
    this.outTimers.set(current.runId, timer);

    return this.getState();
  }

  clear(hard: boolean): ChannelState {
    for (const layer of [...this.layers.keys()]) {
      if (hard) this.forceRemove(layer, this.layers.get(layer)?.runId);
      else this.stop(layer);
    }
    return this.getState();
  }

  ackOutComplete(runId: string): ChannelState {
    for (const [layer, state] of this.layers) {
      if (state.runId === runId) {
        this.forceRemove(layer, runId);
        break;
      }
    }
    return this.getState();
  }

  private forceRemove(layer: number, runId: string | undefined): void {
    const current = this.layers.get(layer);
    if (!current || (runId && current.runId !== runId)) return;
    this.layers.delete(layer);
    this.clearTimersForRun(current.runId);
    this.bump();
  }

  private clearTimersForLayer(layer: number): void {
    const current = this.layers.get(layer);
    if (current) this.clearTimersForRun(current.runId);
  }

  private clearTimersForRun(runId: string): void {
    const inTimer = this.inTimers.get(runId);
    if (inTimer) {
      clearTimeout(inTimer);
      this.inTimers.delete(runId);
    }
    const outTimer = this.outTimers.get(runId);
    if (outTimer) {
      clearTimeout(outTimer);
      this.outTimers.delete(runId);
    }
  }

  private bump(): void {
    this.rev += 1;
  }
}
