import { api, expect, rowByName, selectTreeItem, test, uid } from "./helpers";

test("library starts empty and shows the select prompt", async ({ control }) => {
  await expect(control.getByText("Select a rundown from the library.")).toBeVisible();
});

test("+ FOLDER and + RUNDOWN create visible tree nodes", async ({ control }) => {
  await control.getByRole("button", { name: "+ FOLDER" }).click();
  await expect(control.getByRole("treeitem").filter({ hasText: "New folder" })).toBeVisible();

  await control.getByRole("button", { name: "+ RUNDOWN" }).click();
  await expect(control.getByRole("treeitem").filter({ hasText: "New rundown" })).toBeVisible();
});

test("rundowns nest under folders in the tree and select on click", async ({ control }) => {
  const folder = await api.folders.create(`Folder-${uid()}`);
  const rundown = await api.rundowns.create(`RD-${uid()}`, folder.id);
  // Panel only refetches on mount/focus; refresh to see API-seeded library data.
  await control.reload();

  const folderNode = control.getByRole("treeitem").filter({ hasText: folder.name });
  await expect(folderNode).toBeVisible();

  // Nested rundown stays hidden until its (collapsed) folder is opened.
  const rundownNode = control.getByRole("treeitem").filter({ hasText: rundown.name });
  await expect(rundownNode).toBeHidden();
  await folderNode.click();
  await expect(rundownNode).toBeVisible();

  await rundownNode.click();
  await expect(control.getByTestId("rundown-item")).toHaveCount(0);
});

test("item rows: duplicate, remove, and reorder from the rundown panel", async ({ control }) => {
  const rundown = await api.rundowns.create(`RD-${uid()}`);
  const nameA = `ItemA-${uid()}`;
  const nameB = `ItemB-${uid()}`;
  const a = await api.items.create(rundown.id, "lower-third", nameA, { primary: "A", secondary: "s" });
  const b = await api.items.create(rundown.id, "lower-third", nameB, { primary: "B", secondary: "s" });
  await control.reload();

  await selectTreeItem(control, rundown.name);
  const rows = control.getByTestId("rundown-item");
  await expect(rows).toHaveCount(2);

  // Initial order A, B (insertion order).
  await expect.poll(async () => {
    const texts = await rows.allTextContents();
    return texts.map((t) => (t.includes(nameB) ? "B" : "A")).join("");
  }).toBe("AB");

  // Move B up one slot via its ↑ button → order becomes B, A.
  await rowByName(control, nameB).getByRole("button", { name: "↑" }).click();
  await expect.poll(async () => {
    const texts = await rows.allTextContents();
    return texts.map((t) => (t.includes(nameB) ? "B" : "A")).join("");
  }).toBe("BA");

  // And the reorder is persisted server-side, not just cosmetic.
  const listed = await api.items.listByRundown(rundown.id);
  expect(listed.map((i: any) => i.id)).toEqual([b.id, a.id]);
  // Reorder renumbers sort (documented gap): first item has sort 1.
  expect(listed[0].sort).toBe(1);
  expect(listed[1].sort).toBe(2);

  // Duplicate A → "A copy" row appears.
  await rowByName(control, nameA).getByRole("button", { name: "⧉" }).click();
  await expect(rows).toHaveCount(3);
  await expect(rowByName(control, `${nameA} copy`)).toBeVisible();

  // Remove the copy.
  await rowByName(control, `${nameA} copy`).getByRole("button", { name: "✕" }).click();
  await expect(rows).toHaveCount(2);
});

test("renaming an item via the inspector updates its row", async ({ control }) => {
  const rundown = await api.rundowns.create(`RD-${uid()}`);
  const item = await api.items.create(rundown.id, "lower-third", `Old name-${uid()}`, { primary: "x", secondary: "y" });
  await control.reload();

  await selectTreeItem(control, rundown.name);
  await rowByName(control, item.name).click();

  const newName = `Renamed-${uid()}`;
  await control.getByPlaceholder("Instance name").fill(newName);
  await control.getByRole("button", { name: "RENAME ITEM" }).click();

  await expect(rowByName(control, newName)).toBeVisible();
  await expect(rowByName(control, item.name)).toHaveCount(0);
});
