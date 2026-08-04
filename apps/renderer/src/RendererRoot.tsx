import { useMemo } from "react";
import { LayerHost } from "./LayerHost";
import { sortedLayers, useChannelState, useConnectionStatus } from "./hooks";

export interface RendererRootProps {
  channelId: string;
}

export function RendererRoot({ channelId }: RendererRootProps) {
  const state = useChannelState(channelId);
  const status = useConnectionStatus();

  const params = useMemo(() => new URLSearchParams(location.search), []);
  const transparent = params.get("transparent") !== "0"; // default on
  const showSafeArea = params.get("safe") === "1";
  const scale = params.get("scale");

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{
        backgroundColor: transparent ? "transparent" : "#000",
        // Design doc §10: resolution-independent sizing hook for templates that want it.
        // biome-ignore lint/suspicious/noExplicitAny: CSS custom property
        ["--hydra-scale" as any]: scale ?? "min(calc(100vw / 1920), calc(100vh / 1080))",
      }}
    >
      {sortedLayers(state).map(([layer, layerState]) => (
        <LayerHost key={layerState.runId} layer={layer} layerState={layerState} channelId={channelId} />
      ))}
      {showSafeArea && <SafeAreaGuides />}
      {status !== "open" && <ConnectionBadge status={status} />}
    </div>
  );
}

function SafeAreaGuides() {
  return (
    <div className="pointer-events-none absolute inset-0">
      <div className="absolute inset-[5%] border border-yellow-400/40" />
      <div className="absolute inset-[10%] border border-yellow-400/70" />
    </div>
  );
}

function ConnectionBadge({ status }: { status: string }) {
  return (
    <div className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-1 font-mono text-[10px] text-white/70">
      hydra: {status}
    </div>
  );
}
