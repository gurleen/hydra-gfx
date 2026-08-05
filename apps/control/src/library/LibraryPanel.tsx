import { Button, Panel, Tree, toast } from "@hydra/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../api/client";
import { useUiStore } from "../store/uiStore";
import { defaultPropsFor, templates } from "../templates";
import { buildLibraryTree, resolveLibraryDrop } from "./tree";

export function LibraryPanel() {
  const queryClient = useQueryClient();
  const foldersQuery = useQuery(orpc.library.folders.list.queryOptions());
  const rundownsQuery = useQuery(orpc.library.rundowns.list.queryOptions());

  const selectedRundownId = useUiStore((s) => s.selectedRundownId);
  const selectedFolderId = useUiStore((s) => s.selectedFolderId);
  const setSelectedRundown = useUiStore((s) => s.setSelectedRundown);
  const setSelectedFolder = useUiStore((s) => s.setSelectedFolder);
  const select = useUiStore((s) => s.select);

  const invalidateLibrary = () => {
    queryClient.invalidateQueries({ queryKey: orpc.library.folders.list.key() });
    queryClient.invalidateQueries({ queryKey: orpc.library.rundowns.list.key() });
  };

  const createFolder = useMutation(
    orpc.library.folders.create.mutationOptions({
      onSuccess: invalidateLibrary,
      onError: (e) => toast({ title: "Couldn't create folder", description: String(e), variant: "error" }),
    }),
  );
  const createRundown = useMutation(
    orpc.library.rundowns.create.mutationOptions({
      onSuccess: (rundown) => {
        invalidateLibrary();
        setSelectedRundown(rundown.id);
      },
      onError: (e) => toast({ title: "Couldn't create rundown", description: String(e), variant: "error" }),
    }),
  );
  const reorderRundowns = useMutation(
    orpc.library.rundowns.reorder.mutationOptions({
      onSuccess: invalidateLibrary,
      onError: (e) => toast({ title: "Couldn't reorder rundowns", description: String(e), variant: "error" }),
    }),
  );
  const reorderFolders = useMutation(
    orpc.library.folders.reorder.mutationOptions({
      onSuccess: invalidateLibrary,
      onError: (e) => toast({ title: "Couldn't move folder", description: String(e), variant: "error" }),
    }),
  );

  const handleDrop = (args: { sourceId: string; targetId: string; position: "before" | "after" | "inside" }) => {
    const resolution = resolveLibraryDrop(foldersQuery.data ?? [], rundownsQuery.data ?? [], args);
    if (!resolution) return;
    if (resolution.kind === "reorderRundowns") reorderRundowns.mutate({ folderId: resolution.parentId, orderedIds: resolution.orderedIds });
    else reorderFolders.mutate({ parentId: resolution.parentId, orderedIds: resolution.orderedIds });
  };

  const nodes = buildLibraryTree(foldersQuery.data ?? [], rundownsQuery.data ?? []);
  const selectedId = selectedRundownId ? `rundown:${selectedRundownId}` : selectedFolderId ? `folder:${selectedFolderId}` : null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-4)", minHeight: 0 }}>
      <Panel
        title="Library"
        style={{ flex: 1 }}
        padded={false}
        bodyStyle={{ overflowY: "auto", padding: "var(--sp-2)" }}
        actions={
          <div style={{ display: "flex", gap: 4 }}>
            <Button size="sm" label="+ FOLDER" onClick={() => createFolder.mutate({ parentId: selectedFolderId, name: "New folder" })} />
            <Button size="sm" label="+ RUNDOWN" onClick={() => createRundown.mutate({ folderId: selectedFolderId, name: "New rundown" })} />
          </div>
        }
      >
        <Tree
          nodes={nodes}
          selectedId={selectedId ?? undefined}
          onSelect={(node) => {
            if (node.id.startsWith("rundown:")) setSelectedRundown(node.id.slice("rundown:".length));
            else setSelectedFolder(node.id.slice("folder:".length));
          }}
          draggable
          onDrop={handleDrop}
        />
      </Panel>
      <Panel title="Templates" style={{ flexShrink: 0 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--sp-2)" }}>
          {templates.map((t) => (
            <button
              key={t.manifest.id}
              type="button"
              onClick={() => select({ kind: "adhoc", templateId: t.manifest.id, props: defaultPropsFor(t.manifest.id) })}
              style={{
                textAlign: "left",
                background: "var(--grad-btn)",
                border: "1px solid var(--btn-border)",
                borderRadius: "var(--radius-1)",
                boxShadow: "var(--bevel-raised)",
                padding: "var(--sp-3) var(--sp-4)",
                cursor: "pointer",
                fontFamily: "var(--font-mono)",
              }}
            >
              <div style={{ fontSize: "var(--fs-11)", fontWeight: 600, color: "var(--fg-1)" }}>{t.manifest.name}</div>
              <div style={{ fontSize: "var(--fs-10)", color: "var(--fg-3)", marginTop: 2 }}>{t.manifest.description}</div>
            </button>
          ))}
        </div>
      </Panel>
    </div>
  );
}
