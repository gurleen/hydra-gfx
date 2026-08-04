import type { ChannelId, RunId } from "@hydra/protocol/domain/ids";
import type { Phase } from "@hydra/protocol/domain/playout";
import type { ReactNode } from "react";
import { ChannelMetaProvider, DataFeedProvider, LifecycleProvider } from "./lifecycle";

export interface MockLifecycleProps {
  phase?: Phase;
  channelId?: string;
  layer?: number;
  runId?: string;
  feeds?: Record<string, unknown>;
  onOutComplete?: () => void;
  children: ReactNode;
}

/**
 * Wraps a template component with mock lifecycle/channel-meta/data-feed
 * context so it renders (and can be interacted with) outside the renderer's
 * real LayerHost — for unit tests and Storybook-style previews.
 */
export function MockLifecycle({
  phase = "on",
  channelId = "preview:test",
  layer = 10,
  runId = "test-run",
  feeds = {},
  onOutComplete,
  children,
}: MockLifecycleProps) {
  return (
    <LifecycleProvider value={{ phase, signalOutComplete: () => onOutComplete?.() }}>
      <ChannelMetaProvider value={{ channelId: channelId as ChannelId, layer, runId: runId as RunId }}>
        <DataFeedProvider
          value={{
            subscribe: () => () => {},
            getSnapshot: (feedId) => feeds[feedId],
          }}
        >
          {children}
        </DataFeedProvider>
      </ChannelMetaProvider>
    </LifecycleProvider>
  );
}
