import type { ChannelState } from "@hydra/protocol";
import { useEffect, useSyncExternalStore } from "react";
import type { ConnectionStatus } from "./ws-client";
import { rendererSocket } from "./ws-client";

export function useConnectionStatus(): ConnectionStatus {
  return useSyncExternalStore(
    (onChange) => rendererSocket.onStatusChange(onChange),
    () => rendererSocket.getStatus(),
  );
}

export function useChannelState(channelId: string): ChannelState | undefined {
  useEffect(() => {
    rendererSocket.connect();
  }, []);

  return useSyncExternalStore(
    (onChange) => rendererSocket.subscribeChannel(channelId, onChange),
    () => rendererSocket.getChannelSnapshot(channelId),
  );
}

export function sortedLayers(state: ChannelState | undefined): Array<[number, ChannelState["layers"][string]]> {
  if (!state) return [];
  return Object.entries(state.layers)
    .map(([layer, layerState]) => [Number(layer), layerState] as [number, ChannelState["layers"][string]])
    .sort((a, b) => a[0] - b[0]);
}
