import type { Folder, Rundown } from "@hydra/protocol";
import type { TreeNode } from "@hydra/ui";

export function buildLibraryTree(folders: Folder[], rundowns: Rundown[]): TreeNode[] {
  function childrenOf(folderId: string | null): TreeNode[] {
    const subFolders = folders
      .filter((f) => f.parentId === folderId)
      .sort((a, b) => a.sort - b.sort)
      .map((f) => ({ id: `folder:${f.id}`, label: f.name, droppable: true, children: childrenOf(f.id) }));
    const rundownNodes = rundowns
      .filter((r) => r.folderId === folderId)
      .sort((a, b) => a.sort - b.sort)
      .map((r) => ({ id: `rundown:${r.id}`, label: r.name }));
    return [...subFolders, ...rundownNodes];
  }
  return childrenOf(null);
}

// ---------------------------------------------------------------------------
// Drag-and-drop resolution
// ---------------------------------------------------------------------------

export interface DropResolution {
  kind: "reorderFolders" | "reorderRundowns";
  parentId: string | null;
  orderedIds: string[];
}

type NodeKind = "folder" | "rundown";

function parseNodeId(id: string): { kind: NodeKind; id: string } | null {
  if (id.startsWith("folder:")) return { kind: "folder", id: id.slice("folder:".length) };
  if (id.startsWith("rundown:")) return { kind: "rundown", id: id.slice("rundown:".length) };
  return null;
}

/** True when `folderId` is `moveRoot` itself or any of its descendants. */
function nestCycles(folders: Folder[], moveRoot: string, folderId: string | null): boolean {
  let cur = folderId;
  while (cur != null) {
    if (cur === moveRoot) return true;
    cur = folders.find((f) => f.id === cur)?.parentId ?? null;
  }
  return false;
}

/**
 * Translates a Tree drop into a concrete reorder/move. Folders and rundowns
 * are reordered independently within a container, so reordering a project
 * relative to another project never touches folder sort (and vice-versa).
 */
export function resolveLibraryDrop(
  folders: Folder[],
  rundowns: Rundown[],
  args: { sourceId: string; targetId: string; position: "before" | "after" | "inside" },
): DropResolution | null {
  const source = parseNodeId(args.sourceId);
  const target = parseNodeId(args.targetId);
  if (!source || !target || source.id === target.id) return null;

  const childrenOfKind = (parentId: string | null, kind: NodeKind): string[] => {
    const nodes: string[] = [];
    folders
      .filter((f) => f.parentId === parentId)
      .sort((a, b) => a.sort - b.sort)
      .forEach((f) => nodes.push(`folder:${f.id}`));
    rundowns
      .filter((r) => r.folderId === parentId)
      .sort((a, b) => a.sort - b.sort)
      .forEach((r) => nodes.push(`rundown:${r.id}`));
    return nodes.filter((n) => parseNodeId(n)!.kind === kind);
  };

  const containerOf = (nodeId: string): string | null => {
    const parsed = parseNodeId(nodeId)!;
    if (parsed.kind === "folder") return folders.find((f) => f.id === parsed.id)?.parentId ?? null;
    return rundowns.find((r) => r.id === parsed.id)?.folderId ?? null;
  };

  const resolvedKind: "reorderRundowns" | "reorderFolders" = source.kind === "folder" ? "reorderFolders" : "reorderRundowns";
  const guard = (parentId: string | null): boolean =>
    source.kind === "folder" ? !nestCycles(folders, source.id, parentId) : true;

  if (args.position === "inside") {
    // Nest under the target folder (append to the end of its list).
    if (target.kind !== "folder") return null;
    const parentId = target.id;
    if (!guard(parentId)) return null;
    const sameKind = childrenOfKind(parentId, source.kind);
    const ordered = sameKind.includes(args.sourceId)
      ? [...sameKind.filter((x) => x !== args.sourceId), args.sourceId]
      : [...sameKind, args.sourceId];
    return { kind: resolvedKind, parentId, orderedIds: ordered.map((n) => parseNodeId(n)!.id) };
  }

  // before/after → reorder within the target's container.
  if (source.kind !== target.kind) return null;
  const parentId = containerOf(args.targetId);
  if (!guard(parentId)) return null;
  const without = childrenOfKind(parentId, source.kind).filter((x) => x !== args.sourceId);
  const targetIdx = without.indexOf(args.targetId);
  if (targetIdx === -1) return null;
  const insertAt = args.position === "before" ? targetIdx : targetIdx + 1;
  without.splice(insertAt, 0, args.sourceId);
  return { kind: resolvedKind, parentId, orderedIds: without.map((n) => parseNodeId(n)!.id) };
}
