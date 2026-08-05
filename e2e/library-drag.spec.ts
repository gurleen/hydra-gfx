import { api, expect, test, uid } from "./helpers";

// ---------------------------------------------------------------------------
// Drag-and-drop in the library tree. Projects (rundowns) can be reordered,
// dragged into folders, and nested under folders. All of it must persist to
// the DB, which we assert both via the REST API and a page reload.
// ---------------------------------------------------------------------------

type Zone = "before" | "after" | "inside";

interface RundownLike {
  id: string;
  name: string;
  folderId: string | null;
}

interface FolderLike {
  id: string;
  name: string;
  parentId: string | null;
}

// `api` returns untyped REST payloads; cast to the known domain shape.
const rundowns = async (): Promise<RundownLike[]> => (await api.rundowns.list()) as RundownLike[];
const folders = async (): Promise<FolderLike[]> => (await api.folders.list()) as FolderLike[];

/**
 * Native HTML5 drag-and-drop. Playwright's `dragTo` is unreliable for HTML5
 * DnD (the drag ghost "intercepts pointer events"), so we drive the real
 * drag event sequence directly: dragstart on the source, then dragover + drop
 * on the target at a client offset that maps to the requested zone. This
 * exercises the Tree's actual drag handlers and gives precise positional
 * control (before/after/inside a row).
 */
async function dragTo(page: import("@playwright/test").Page, source: import("@playwright/test").Locator, target: import("@playwright/test").Locator, zone: Zone) {
  const src = await source.elementHandle();
  const dst = await target.elementHandle();
  if (!src || !dst) throw new Error("cannot resolve drag nodes");
  const box = (await target.boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = zone === "before" ? box.y + 2 : zone === "after" ? box.y + box.height - 2 : box.y + box.height / 2;
  await page.evaluate(
    ({ srcEl, dstEl, cx, cy }) => {
      const dt = new DataTransfer();
      srcEl.dispatchEvent(new DragEvent("dragstart", { bubbles: true, cancelable: true, dataTransfer: dt }));
      dstEl.dispatchEvent(new DragEvent("dragover", { bubbles: true, cancelable: true, clientX: cx, clientY: cy, dataTransfer: dt }));
      dstEl.dispatchEvent(new DragEvent("drop", { bubbles: true, cancelable: true, clientX: cx, clientY: cy, dataTransfer: dt }));
      srcEl.dispatchEvent(new DragEvent("dragend", { bubbles: true, dataTransfer: dt }));
    },
    { srcEl: src, dstEl: dst, cx, cy },
  );
  // Let the post-drop refetch settle.
  await page.waitForTimeout(150);
}

function treeItem(page: import("@playwright/test").Page, label: string) {
  return page.getByRole("treeitem").filter({ hasText: label }).first();
}

/** Names of top-level rundowns currently rendered in the tree, in DOM order. */
async function rootRundownOrder(page: import("@playwright/test").Page): Promise<string[]> {
  const names = (await page.getByRole("treeitem").allTextContents()).map((t) => t.replace(/▸/g, "").trim());
  return names.filter(Boolean);
}

test("drag a project before another reorders it and the order persists", async ({ control }) => {
  const a = await api.rundowns.create(`RD-A-${uid()}`);
  const b = await api.rundowns.create(`RD-B-${uid()}`);
  const c = await api.rundowns.create(`RD-C-${uid()}`);
  await control.reload();

  // Initial order: A, B, C (insertion order).
  await expect.poll(async () => rootRundownOrder(control)).toEqual([a.name, b.name, c.name]);

  // Drag C to land just above A → new order C, A, B.
  await dragTo(control, treeItem(control, c.name), treeItem(control, a.name), "before");

  await expect.poll(async () => (await rundowns()).map((r) => r.name)).toEqual([c.name, a.name, b.name]);

  // Persisted server-side, so a fresh reload shows the same order.
  await control.reload();
  await expect.poll(async () => rootRundownOrder(control)).toEqual([c.name, a.name, b.name]);
});

test("drag a project onto a folder moves it into that folder and persists", async ({ control }) => {
  const folder = await api.folders.create(`Folder-${uid()}`);
  const rundown = await api.rundowns.create(`RD-${uid()}`);
  await control.reload();

  const folderNode = treeItem(control, folder.name);
  const rundownNode = treeItem(control, rundown.name);
  await expect(rundownNode).toBeVisible();
  await expect(folderNode).toBeVisible();

  // Drop onto the middle of the folder row → nest inside that folder.
  await dragTo(control, rundownNode, folderNode, "inside");

  await expect.poll(async () => (await rundowns()).find((r) => r.id === rundown.id)?.folderId).toBe(folder.id);

  // After a reload the project lives under the folder (open it to reveal it).
  await control.reload();
  const folderAfter = treeItem(control, folder.name);
  await folderAfter.click();
  await expect(treeItem(control, rundown.name)).toBeVisible();
});

test("drag a project into a nested folder and drag a folder to nest it", async ({ control }) => {
  const f1 = await api.folders.create(`Folder1-${uid()}`);
  const f2 = await api.folders.create(`Folder2-${uid()}`, f1.id); // nested under f1
  const f3 = await api.folders.create(`Folder3-${uid()}`); // at root, will be nested into f2
  const rundown = await api.rundowns.create(`RD-${uid()}`);
  await control.reload();

  // Open f1 so its child f2 is visible.
  const f1Node = treeItem(control, f1.name);
  await f1Node.click();
  const f2Node = treeItem(control, f2.name);
  await expect(f2Node).toBeVisible();

  // Nest f3 (at root) into f2 via drag.
  await dragTo(control, treeItem(control, f3.name), f2Node, "inside");
  await expect.poll(async () => (await folders()).find((f) => f.id === f3.id)?.parentId).toBe(f2.id);

  // Drag the project into the now-nested f2.
  await dragTo(control, treeItem(control, rundown.name), f2Node, "inside");
  await expect.poll(async () => (await rundowns()).find((r) => r.id === rundown.id)?.folderId).toBe(f2.id);

  // Both persist across a reload: f3 inside f2, and the project inside f2.
  await control.reload();
  const f1After = treeItem(control, f1.name);
  await f1After.click();
  const f2After = treeItem(control, f2.name);
  await expect(f2After).toBeVisible();
  await f2After.click();
  await expect(treeItem(control, f3.name)).toBeVisible();
  await expect(treeItem(control, rundown.name)).toBeVisible();
});
