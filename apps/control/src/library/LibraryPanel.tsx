import { Button, Tree, toast } from "@hydra/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { orpc } from "../api/client";
import { useUiStore } from "../store/uiStore";
import { defaultPropsFor, templates } from "../templates";
import { buildLibraryTree } from "./tree";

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

  const nodes = buildLibraryTree(foldersQuery.data ?? [], rundownsQuery.data ?? []);
  const selectedId = selectedRundownId ? `rundown:${selectedRundownId}` : selectedFolderId ? `folder:${selectedFolderId}` : null;

  return (
    <div className="flex h-full flex-col border-r border-hydra-border">
      <div className="flex items-center justify-between border-b border-hydra-border p-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-hydra-muted">Library</span>
        <div className="flex gap-1">
          <Button size="sm" onClick={() => createFolder.mutate({ parentId: selectedFolderId, name: "New folder" })}>
            + Folder
          </Button>
          <Button size="sm" onClick={() => createRundown.mutate({ folderId: selectedFolderId, name: "New rundown" })}>
            + Rundown
          </Button>
        </div>
      </div>
      <div className="flex-1 overflow-y-auto p-1">
        <Tree
          nodes={nodes}
          selectedId={selectedId ?? undefined}
          onSelect={(node) => {
            if (node.id.startsWith("rundown:")) setSelectedRundown(node.id.slice("rundown:".length));
            else setSelectedFolder(node.id.slice("folder:".length));
          }}
        />
      </div>
      <div className="border-t border-hydra-border p-2">
        <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-hydra-muted">Templates</div>
        <div className="flex flex-col gap-1">
          {templates.map((t) => (
            <button
              key={t.manifest.id}
              type="button"
              onClick={() => select({ kind: "adhoc", templateId: t.manifest.id, props: defaultPropsFor(t.manifest.id) })}
              className="rounded-md border border-hydra-border px-2 py-1.5 text-left text-sm hover:bg-white/5"
            >
              <div className="font-medium">{t.manifest.name}</div>
              <div className="text-xs text-hydra-muted">{t.manifest.description}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
