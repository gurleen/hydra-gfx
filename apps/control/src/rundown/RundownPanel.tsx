import type { ChannelState, RundownItem } from "@hydra/protocol";
import { Badge, Button, Panel, toast } from "@hydra/ui";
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

  return (
    <Panel title="Rundown" meta={items.length ? `${items.length} ITEMS` : undefined} padded={false} bodyStyle={{ overflowY: "auto" }}>
      {!rundownId && (
        <div style={{ padding: "var(--sp-6)", fontSize: "var(--fs-11)", color: "var(--fg-3)" }}>Select a rundown from the library.</div>
      )}
      {rundownId &&
        items.map((item, index) => {
          const isOnAir = onAir.has(item.id);
          const isSelected = selection?.kind === "item" && selection.itemId === item.id;
          const template = templateById.get(item.templateId);
          return (
            <div
              key={item.id}
              data-testid="rundown-item"
              onClick={() => pickItem(item)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "var(--sp-3)",
                minHeight: "var(--row-h)",
                padding: "var(--sp-2) var(--sp-4)",
                borderBottom: "1px solid var(--line-1)",
                cursor: "pointer",
                background: isSelected ? "var(--info-bg)" : "transparent",
                boxShadow: isSelected ? "inset 2px 0 0 var(--info)" : "none",
                fontFamily: "var(--font-mono)",
              }}
            >
              <span style={{ width: 14, flexShrink: 0, fontSize: "var(--fs-10)", color: "var(--fg-3)", fontVariantNumeric: "tabular-nums" }}>
                {index < 9 ? index + 1 : ""}
              </span>
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: "50%",
                  flexShrink: 0,
                  background: isOnAir ? "var(--tally-pgm)" : "var(--line-2)",
                  boxShadow: isOnAir ? "var(--glow-pgm)" : "none",
                }}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: "var(--fs-11)", color: "var(--fg-1)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {item.name}
                </div>
                <div style={{ fontSize: "var(--fs-10)", color: "var(--fg-3)" }}>{template?.manifest.name ?? item.templateId}</div>
              </div>
              {isOnAir && <Badge kind="pgm" dot label="AIR" />}
              <div style={{ display: "flex", gap: 2 }}>
                <Button
                  size="sm"
                  variant="ghost"
                  label="↑"
                  onClick={(e) => {
                    e.stopPropagation();
                    move(item, -1);
                  }}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  label="↓"
                  onClick={(e) => {
                    e.stopPropagation();
                    move(item, 1);
                  }}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  label="⧉"
                  onClick={(e) => {
                    e.stopPropagation();
                    duplicateItem.mutate({ id: item.id });
                  }}
                />
                <Button
                  size="sm"
                  variant="ghost"
                  label="✕"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isOnAir) {
                      toast({ title: "Item is on air", description: "Stop it before removing.", variant: "error" });
                      return;
                    }
                    removeItem.mutate({ id: item.id });
                  }}
                />
              </div>
            </div>
          );
        })}
      {rundownId && items.length === 0 && (
        <div style={{ padding: "var(--sp-6)", fontSize: "var(--fs-11)", color: "var(--fg-3)" }}>
          No items yet. Play a template and "save as item".
        </div>
      )}
    </Panel>
  );
}
