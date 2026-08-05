import type { ChannelId, LayerState, RunId } from "@hydra/protocol";
import { ChannelMetaProvider, DataFeedProvider, LifecycleProvider } from "@hydra/template-kit";
import { templates } from "@hydra/templates";
import { useEffect } from "react";
import { LayerErrorBoundary } from "./ErrorBoundary";
import { rendererSocket } from "./ws-client";

export interface LayerHostProps {
  channelId: string;
  layer: number;
  layerState: LayerState;
}

const templateById = new Map(templates.map((t) => [t.manifest.id as string, t]));

const dataFeedContextValue = {
  subscribe: (feedId: string, onChange: () => void) => rendererSocket.subscribeFeed(feedId, onChange),
  getSnapshot: (feedId: string) => rendererSocket.getFeedSnapshot(feedId),
};

export function LayerHost({ channelId, layer, layerState }: LayerHostProps) {
  const template = templateById.get(layerState.templateId);

  // If the renderer joins while a layer is already exiting, there's no
  // animation to replay (the component mounts directly in `out`) — complete it
  // immediately so the server removes the layer. Runs once per mount; LayerHost
  // keys on runId, so a normal in→on→out transition never remounts.
  useEffect(() => {
    if (layerState.phase === "out") {
      rendererSocket.signalOutComplete(channelId, layerState.runId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!template) {
    console.error(`[hydra] unknown template "${layerState.templateId}" on layer ${layer}`);
    return null;
  }

  const Component = template.component;

  return (
    <LayerErrorBoundary templateId={layerState.templateId}>
      <LifecycleProvider
        value={{
          phase: layerState.phase,
          signalOutComplete: () => rendererSocket.signalOutComplete(channelId, layerState.runId),
        }}
      >
        <ChannelMetaProvider value={{ channelId: channelId as ChannelId, layer, runId: layerState.runId as RunId }}>
          <DataFeedProvider value={dataFeedContextValue}>
            {/* eslint-disable-next-line @typescript-eslint/no-explicit-any -- props are validated server-side against the template's own schema */}
            <Component {...(layerState.props as any)} />
          </DataFeedProvider>
        </ChannelMetaProvider>
      </LifecycleProvider>
    </LayerErrorBoundary>
  );
}
