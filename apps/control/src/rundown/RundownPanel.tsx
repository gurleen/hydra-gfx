import type { ChannelState, RundownItem } from "@hydra/protocol";
import { Button, toast } from "@hydra/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { orpc } from "../api/client";
import { useUiStore } from "../store/uiStore";
import { templateById } from "../templates";
import { useChannelState } from "../ws/hooks";

function onAirItemIds(state: ChannelState | undefined): Set<string> {
  const ids = new Set<string>();
  if (!state) return ids;
  for (const layer of Object.values(state.layers)) {
    if (layer.itemId) ids.add(layer.itemId);
  }
  return ids;
}

export function RundownPanel() {
  const queryClient = useQueryClient();
  const rundownId = useUiStore((s) => s.selectedRundownId);
  const selection = useUiStore((s) => s.selection);
  const select = useUiStore((s) => s.select);

  const programState = useChannelState("program");
  const onAir = onAirItemIds(programState);

  const itemsQuery = useQuery({
    ...orpc.library.items.listByRundown.queryOptions({ input: { rundownId: rundownId ?? "" } }),
    enabled: !!rundownId,
  });

  const invalidate = () => {
    if (rundownId) queryClient.invalidateQueries({ queryKey: orpc.library.items.listByRundown.key({ input: { rundownId } }) });
  };

  const reorder = useMutation(orpc.library.items.reorder.mutationOptions({ onSuccess: invalidate }));
  const removeItem = useMutation(
    orpc.library.items.remove.mutationOptions({
      onSuccess: () => {
        invalidate();
        select(null);
      },
    }),
  );
  const duplicateItem = useMutation(orpc.library.items.duplicate.mutationOptions({ onSuccess: invalidate }));
  const stop = useMutation(orpc.playout.stop.mutationOptions());

  const items = itemsQuery.data ?? [];

  function pickItem(item: RundownItem) {
    select({ kind: "item", itemId: item.id, rundownId: item.rundownId, templateId: item.templateId, name: item.name, props: item.props });
  }

  function move(item: RundownItem, direction: -1 | 1) {
    const index = items.findIndex((i) => i.id === item.id);
    const swapWith = items[index + direction];
    if (!swapWith || !rundownId) return;
    const ordered = [...items];
    const tmp = ordered[index]!;
    ordered[index] = ordered[index + direction]!;
    ordered[index + direction] = tmp;
    reorder.mutate({ rundownId, orderedItemIds: ordered.map((i) => i.id) });
  }

  // Keyboard: number keys select rows, Backspace stops the selected item if it's on air.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLElement && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= 9 && items[n - 1]) {
        pickItem(items[n - 1] as RundownItem);
        return;
      }
      if (e.key === "Backspace" && selection?.kind === "item") {
        const runLayer = programState && Object.entries(programState.layers).find(([, l]) => l.itemId === selection.itemId);
        if (runLayer) stop.mutate({ channelId: "program", layer: Number(runLayer[0]) });
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, selection, programState]);

  if (!rundownId) {
    return <div className="flex h-full items-center justify-center text-sm text-hydra-muted">Select a rundown</div>;
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-hydra-border p-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-hydra-muted">Rundown</span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {items.map((item, index) => {
          const isOnAir = onAir.has(item.id);
          const isSelected = selection?.kind === "item" && selection.itemId === item.id;
          const template = templateById.get(item.templateId);
          return (
            <div
              key={item.id}
              onClick={() => pickItem(item)}
              className={`flex cursor-pointer items-center gap-2 border-b border-hydra-border/50 px-3 py-2 text-sm hover:bg-white/5 ${
                isSelected ? "bg-hydra-accent/15" : ""
              }`}
            >
              <span className="w-4 text-xs text-hydra-muted">{index < 9 ? index + 1 : ""}</span>
              <span className={`h-2 w-2 shrink-0 rounded-full ${isOnAir ? "bg-hydra-accent" : "bg-hydra-border"}`} />
              <div className="min-w-0 flex-1">
                <div className="truncate">{item.name}</div>
                <div className="text-xs text-hydra-muted">{template?.manifest.name ?? item.templateId}</div>
              </div>
              {isOnAir && <span className="rounded bg-hydra-accent px-1.5 py-0.5 text-[10px] font-bold text-white">AIR</span>}
              <div className="flex gap-0.5 opacity-0 group-hover:opacity-100">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    move(item, -1);
                  }}
                >
                  ↑
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    move(item, 1);
                  }}
                >
                  ↓
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    duplicateItem.mutate({ id: item.id });
                  }}
                >
                  ⧉
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isOnAir) {
                      toast({ title: "Item is on air", description: "Stop it before removing.", variant: "error" });
                      return;
                    }
                    removeItem.mutate({ id: item.id });
                  }}
                >
                  ✕
                </Button>
              </div>
            </div>
          );
        })}
        {items.length === 0 && <div className="p-4 text-sm text-hydra-muted">No items yet. Play a template and "save as item".</div>}
      </div>
    </div>
  );
}
