import type { ChannelState } from "@hydra/protocol";
import { AutoForm } from "@hydra/autoform";
import type { ControlProps } from "@hydra/template-kit";
import { Badge, Button, Dialog, Input, Panel, Switch, toast } from "@hydra/ui";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type ComponentType, useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { orpc } from "../api/client";
import type { Selection } from "../store/uiStore";
import { useUiStore } from "../store/uiStore";
import { templateById } from "../templates";
import { useChannelState } from "../ws/hooks";
import { PreviewPane } from "./PreviewPane";

const PREVIEW_DEBOUNCE_MS = 150;

const labelStyle = {
  fontSize: "var(--fs-10)",
  color: "var(--fg-2)",
  letterSpacing: "var(--label-tracking)",
  textTransform: "uppercase" as const,
};

/**
 * Ad-hoc plays have no item provenance, so on-air detection for them is a
 * best-effort layer+template match — good enough for the single-operator v1
 * scope (design doc §1.2). Item-backed selections match on `itemId`.
 */
function findOnAirLayer(selection: Selection, layer: number, state: ChannelState | undefined): number | undefined {
  if (!state) return undefined;
  const layerState = state.layers[String(layer)];
  if (!layerState || layerState.templateId !== selection.templateId) return undefined;
  const matches = selection.kind === "item" ? layerState.itemId === selection.itemId : layerState.itemId === null;
  return matches ? layer : undefined;
}

export function InspectorPanel() {
  const queryClient = useQueryClient();
  const selection = useUiStore((s) => s.selection);
  const select = useUiStore((s) => s.select);
  const patchDraftProps = useUiStore((s) => s.patchDraftProps);
  const liveEdit = useUiStore((s) => s.liveEdit);
  const toggleLiveEdit = useUiStore((s) => s.toggleLiveEdit);
  const previewChannelId = useUiStore((s) => s.previewChannelId);
  const selectedRundownId = useUiStore((s) => s.selectedRundownId);

  const programState = useChannelState("program");
  const [confirmTake, setConfirmTake] = useState(false);

  const play = useMutation(orpc.playout.play.mutationOptions());
  const update = useMutation(orpc.playout.update.mutationOptions());
  const stop = useMutation(orpc.playout.stop.mutationOptions());
  const updateItem = useMutation(
    orpc.library.items.update.mutationOptions({
      onSuccess: (updated) => {
        if (selectedRundownId) {
          queryClient.invalidateQueries({ queryKey: orpc.library.items.listByRundown.key({ input: { rundownId: selectedRundownId } }) });
        }
        // Keep the selection in sync so the inspector meta shows the new name
        // and further edits target it.
        select({ kind: "item", itemId: updated.id, rundownId: updated.rundownId, templateId: updated.templateId, name: updated.name, props: updated.props });
      },
      onError: (e) => toast({ title: "Couldn't rename item", description: String(e), variant: "error" }),
    }),
  );
  const createItem = useMutation(
    orpc.library.items.create.mutationOptions({
      onSuccess: (item) => {
        if (selectedRundownId) {
          queryClient.invalidateQueries({ queryKey: orpc.library.items.listByRundown.key({ input: { rundownId: selectedRundownId } }) });
        }
        select({ kind: "item", itemId: item.id, rundownId: item.rundownId, templateId: item.templateId, name: item.name, props: item.props });
        toast({ title: "Saved to rundown", variant: "success" });
      },
    }),
  );

  const template = selection ? templateById.get(selection.templateId) : undefined;
  const layer = template?.manifest.defaultLayer ?? 0;
  const onAirLayer = selection ? findOnAirLayer(selection, layer, programState) : undefined;

  const targetKey = selection ? `${selection.kind}:${selection.kind === "item" ? selection.itemId : selection.templateId}` : null;
  const lastTargetKey = useRef<string | null>(null);
  const [name, setName] = useState("");

  // New selection target → mount fresh on the preview channel (intro plays once).
  useEffect(() => {
    if (!selection || !template) return;
    if (targetKey === lastTargetKey.current) return;
    lastTargetKey.current = targetKey;
    setName(selection.kind === "item" ? selection.name : template.manifest.name);
    play.mutate({
      channelId: previewChannelId,
      templateId: selection.templateId,
      props: selection.props,
      layer,
      itemId: selection.kind === "item" ? selection.itemId : null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetKey]);

  // Same target, props changed → debounce into an update (no intro replay),
  // on the preview channel always, and on program too if this run is live
  // and "live edit" is on — design doc §7.
  useEffect(() => {
    if (!selection || targetKey !== lastTargetKey.current) return;
    const timer = setTimeout(() => {
      update.mutate({ channelId: previewChannelId, layer, props: selection.props, mode: "replace" });
      if (liveEdit && onAirLayer !== undefined) {
        update.mutate({ channelId: "program", layer: onAirLayer, props: selection.props, mode: "replace" });
      }
    }, PREVIEW_DEBOUNCE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selection?.props]);

  if (!selection || !template) {
    return (
      <Panel title="Inspector">
        <div style={{ fontSize: "var(--fs-11)", color: "var(--fg-3)" }}>Select an item or a template.</div>
      </Panel>
    );
  }

  // Rendering "whatever custom control this template registered" generically
  // means we can't keep its specific prop schema type here — each template's
  // control has a different one. Same erasure LayerHost does for `component`.
  const Control = template.control as ComponentType<ControlProps<{ schema: z.ZodObject }>> | undefined;

  function take() {
    if (!selection) return;
    play.mutate({
      channelId: "program",
      templateId: selection.templateId,
      props: selection.props,
      layer,
      itemId: selection.kind === "item" ? selection.itemId : null,
    });
    setConfirmTake(false);
  }

  return (
    <Panel
      title="Inspector"
      meta={selection.kind === "item" ? selection.name : template.manifest.name}
      actions={<Badge kind={onAirLayer !== undefined ? "pgm" : "neutral"} dot label={onAirLayer !== undefined ? "ON AIR" : "OFF"} />}
      bodyStyle={{ overflowY: "auto", display: "flex", flexDirection: "column", gap: "var(--sp-5)" }}
    >
      <PreviewPane channelId={previewChannelId} />

      <label style={{ display: "flex", flexDirection: "column", gap: "var(--sp-2)" }}>
        <span style={labelStyle}>Instance name</span>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Instance name" />
      </label>

      {Control ? (
        <Control
          value={selection.props}
          onChange={(patch) => patchDraftProps(patch as Record<string, unknown>)}
          playout={{
            status: onAirLayer !== undefined ? "on-air" : "preview",
            play: () =>
              play.mutate({
                channelId: "program",
                templateId: selection.templateId,
                props: selection.props,
                layer,
                itemId: selection.kind === "item" ? selection.itemId : null,
              }),
            update: () => onAirLayer !== undefined && update.mutate({ channelId: "program", layer: onAirLayer, props: selection.props, mode: "replace" }),
            stop: () => onAirLayer !== undefined && stop.mutate({ channelId: "program", layer: onAirLayer }),
          }}
        />
      ) : (
        <AutoForm schema={template.manifest.schema} value={selection.props} onChange={(next) => patchDraftProps(next)} />
      )}

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={labelStyle}>Live edit (push while on air)</span>
        <Switch checked={liveEdit} onChange={toggleLiveEdit} />
      </div>

      <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: "var(--sp-3)", borderTop: "1px solid var(--line-1)", paddingTop: "var(--sp-4)" }}>
        {selection.kind === "adhoc" && (
          <Button
            label={selectedRundownId ? "SAVE AS ITEM" : "SAVE AS ITEM (SELECT A RUNDOWN)"}
            disabled={!selectedRundownId}
            onClick={() =>
              selectedRundownId &&
              createItem.mutate({ rundownId: selectedRundownId, templateId: selection.templateId, name, props: selection.props, layerOverride: null })
            }
          />
        )}
        {selection.kind === "item" && name !== selection.name && (
          <Button variant="ghost" label="RENAME ITEM" onClick={() => updateItem.mutate({ id: selection.itemId, name })} />
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "var(--sp-2)" }}>
          <Button label="PREVIEW" onClick={() => update.mutate({ channelId: previewChannelId, layer, props: selection.props, mode: "replace" })} />
          <Button label="TAKE" variant="take" size="lg" onClick={() => setConfirmTake(true)} />
          <Button
            label="UPDATE"
            disabled={onAirLayer === undefined}
            onClick={() => onAirLayer !== undefined && update.mutate({ channelId: "program", layer: onAirLayer, props: selection.props, mode: "replace" })}
          />
          <Button label="STOP" disabled={onAirLayer === undefined} onClick={() => onAirLayer !== undefined && stop.mutate({ channelId: "program", layer: onAirLayer })} />
        </div>
      </div>

      {confirmTake && (
        <Dialog
          title="TAKE TO AIR?"
          message={`TAKE "${name}" TO PROGRAM?`}
          detail={`${template.manifest.name} · LAYER ${layer}`}
          confirmLabel="TAKE"
          confirmVariant="take"
          onConfirm={take}
          onCancel={() => setConfirmTake(false)}
        />
      )}
    </Panel>
  );
}
