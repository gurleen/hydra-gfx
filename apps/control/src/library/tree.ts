import type { Folder, Rundown } from "@hydra/protocol";
import type { TreeNode } from "@hydra/ui";

export function buildLibraryTree(folders: Folder[], rundowns: Rundown[]): TreeNode[] {
  function childrenOf(folderId: string | null): TreeNode[] {
    const subFolders = folders
      .filter((f) => f.parentId === folderId)
      .sort((a, b) => a.sort - b.sort)
      .map((f) => ({ id: `folder:${f.id}`, label: f.name, children: childrenOf(f.id) }));
    const rundownNodes = rundowns
      .filter((r) => r.folderId === folderId)
      .sort((a, b) => a.sort - b.sort)
      .map((r) => ({ id: `rundown:${r.id}`, label: r.name }));
    return [...subFolders, ...rundownNodes];
  }
  return childrenOf(null);
}
