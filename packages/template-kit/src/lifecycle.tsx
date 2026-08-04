import type { ChannelId, RunId } from "@hydra/protocol/domain/ids";
import type { Phase } from "@hydra/protocol/domain/playout";
import { createContext, useContext, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import type { z } from "zod";

// ---------------------------------------------------------------------------
// Lifecycle: phase + outComplete signal
// ---------------------------------------------------------------------------

export interface LifecycleContextValue {
  phase: Phase;
  signalOutComplete: () => void;
}

export const LifecycleContext = createContext<LifecycleContextValue | undefined>(undefined);

export function LifecycleProvider({ value, children }: { value: LifecycleContextValue; children: ReactNode }) {
  return <LifecycleContext.Provider value={value}>{children}</LifecycleContext.Provider>;
}

/** Renderer-provided phase (`in`/`on`/`out`) and the exit-animation-complete signal. */
export function useLifecycle(): LifecycleContextValue {
  const ctx = useContext(LifecycleContext);
  if (!ctx) throw new Error("useLifecycle must be used within a template mounted by the renderer's LayerHost");
  return ctx;
}

// ---------------------------------------------------------------------------
// Channel meta: which channel/layer/run this instance is mounted on
// ---------------------------------------------------------------------------

export interface ChannelMetaContextValue {
  channelId: ChannelId;
  layer: number;
  runId: RunId;
}

export const ChannelMetaContext = createContext<ChannelMetaContextValue | undefined>(undefined);

export function ChannelMetaProvider({ value, children }: { value: ChannelMetaContextValue; children: ReactNode }) {
  return <ChannelMetaContext.Provider value={value}>{children}</ChannelMetaContext.Provider>;
}

export function useChannelMeta(): ChannelMetaContextValue {
  const ctx = useContext(ChannelMetaContext);
  if (!ctx) throw new Error("useChannelMeta must be used within a template mounted by the renderer's LayerHost");
  return ctx;
}

// ---------------------------------------------------------------------------
// Data feeds: keyed, server-held JSON that external producers publish into
// ---------------------------------------------------------------------------

export interface DataFeedContextValue {
  /** Subscribe to a feed's raw value; call the returned cleanup on unmount. */
  subscribe: (feedId: string, onChange: () => void) => () => void;
  getSnapshot: (feedId: string) => unknown;
}

export const DataFeedContext = createContext<DataFeedContextValue | undefined>(undefined);

export function DataFeedProvider({ value, children }: { value: DataFeedContextValue; children: ReactNode }) {
  return <DataFeedContext.Provider value={value}>{children}</DataFeedContext.Provider>;
}

/**
 * Subscribes (lazily, on first use) to a data feed and returns its value
 * validated against `schema`, or `undefined` while absent/invalid. Feed data
 * and template props are orthogonal — see design doc §11.
 */
export function useDataFeed<S extends z.ZodType>(feedId: string, schema: S): z.output<S> | undefined {
  const ctx = useContext(DataFeedContext);
  if (!ctx) throw new Error("useDataFeed must be used within a template mounted by the renderer's LayerHost");
  const raw = useSyncExternalStore(
    (onChange) => ctx.subscribe(feedId, onChange),
    () => ctx.getSnapshot(feedId),
  );
  if (raw === undefined) return undefined;
  const parsed = schema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
}
