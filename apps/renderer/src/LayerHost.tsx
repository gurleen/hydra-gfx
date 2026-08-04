import type { ChannelId, LayerState, RunId } from "@hydra/protocol";
import { ChannelMetaProvider, DataFeedProvider, LifecycleProvider } from "@hydra/template-kit";
import { templates } from "@hydra/templates";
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
