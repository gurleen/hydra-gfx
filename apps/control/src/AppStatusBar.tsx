import { StatusBar } from "@hydra/ui";
import type { StatusBarItem } from "@hydra/ui";
import { useQuery } from "@tanstack/react-query";
import { orpc } from "./api/client";
import { useConnectionStatus } from "./ws/hooks";

function timeAgo(ms: number): string {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return `${s}S`;
  return `${Math.round(s / 60)}M`;
}

export function AppStatusBar() {
  const status = useConnectionStatus();
  const connections = useQuery({ ...orpc.system.connections.queryOptions(), refetchInterval: 5000 });
  const feeds = useQuery({ ...orpc.data.list.queryOptions(), refetchInterval: 5000 });

  const programRenderers = (connections.data ?? []).filter(
    (c) => c.role === "renderer" && c.subscriptions.includes("channel:program"),
  ).length;

  const items: StatusBarItem[] = [
    { label: "SERVER", value: status === "open" ? "OK" : "…", kind: status === "open" ? "ok" : "warn" },
    {
      label: "PROGRAM RENDERER",
      value: programRenderers > 0 ? `${programRenderers} WATCHING` : "NONE",
      kind: programRenderers > 0 ? "ok" : "neutral",
    },
    {
      label: "FEEDS",
      value: (feeds.data ?? []).length === 0 ? "NONE" : feeds.data?.map((f) => `${f.feedId} ${timeAgo(f.updatedAt)}`).join(", "),
      kind: "neutral",
    },
  ];

  return <StatusBar items={items} />;
}
