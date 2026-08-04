import type { ChannelState } from "@hydra/protocol";
import { useEffect, useSyncExternalStore } from "react";
import { type ConnectionStatus, controlSocket } from "./control-socket";

export function useConnectionStatus(): ConnectionStatus {
  useEffect(() => {
    controlSocket.connect();
  }, []);
  return useSyncExternalStore(
    (onChange) => controlSocket.onStatusChange(onChange),
    () => controlSocket.getStatus(),
  );
}

export function useChannelState(channelId: string): ChannelState | undefined {
  useEffect(() => {
    controlSocket.connect();
  }, []);
  return useSyncExternalStore(
    (onChange) => controlSocket.subscribeChannel(channelId, onChange),
    () => controlSocket.getChannelSnapshot(channelId),
  );
}
