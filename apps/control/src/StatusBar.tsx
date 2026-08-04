import { useQuery } from "@tanstack/react-query";
import { orpc } from "./api/client";
import { useConnectionStatus } from "./ws/hooks";

function timeAgo(ms: number): string {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  if (s < 60) return `${s}s`;
  return `${Math.round(s / 60)}m`;
}

export function StatusBar() {
  const status = useConnectionStatus();
  const connections = useQuery({ ...orpc.system.connections.queryOptions(), refetchInterval: 5000 });
  const feeds = useQuery({ ...orpc.data.list.queryOptions(), refetchInterval: 5000 });

  const programRenderers = (connections.data ?? []).filter(
    (c) => c.role === "renderer" && c.subscriptions.includes("channel:program"),
  ).length;

  return (
    <div className="flex items-center gap-4 border-t border-hydra-border bg-hydra-panel px-3 py-1.5 text-xs text-hydra-muted">
      <span className={status === "open" ? "text-emerald-400" : "text-red-400"}>
        Server {status === "open" ? "✓" : "…"}
      </span>
      <span>
        Program renderer {programRenderers > 0 ? "✓" : "—"} ({programRenderers})
      </span>
      <span>
        feeds:{" "}
        {(feeds.data ?? []).length === 0
          ? "none"
          : (feeds.data ?? []).map((f) => `${f.feedId} ${timeAgo(f.updatedAt)}`).join(", ")}
      </span>
    </div>
  );
}
