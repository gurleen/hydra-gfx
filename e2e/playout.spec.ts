import {
  api,
  autoformField,
  blurActiveElement,
  expect,
  liveEditSwitch,
  rowByName,
  selectItem,
  selectTreeItem,
  stopButton,
  take,
  templateTile,
  test,
  uid,
  updateButton,
} from "./helpers";

// The suite is serial and shares the server's `program` channel — every
// playout test starts from a cleared layer so nothing leaks between tests.
test.beforeEach(async () => {
  await api.playout.clear("program");
});

async function seedItem(name: string, primary: string): Promise<{ rundown: string; item: string }> {
  const r = await api.rundowns.create(`RD-${uid()}`);
  await api.items.create(r.id, "lower-third", name, { primary, secondary: "Producer" });
  return { rundown: r.name, item: name };
}

async function openItem(control: Parameters<typeof selectTreeItem>[0], rundown: string, item: string): Promise<void> {
  // Rundowns/items seeded via the REST surface — the panel only refetches the
  // library on mount/focus (single-writer model, §1.2), so refresh it to pick
  // up data created behind its back.
  await control.reload();
  await selectTreeItem(control, rundown);
  await selectItem(control, item);
}

test("selecting an item mounts it in the preview pane; edits push to preview live", async ({ control }) => {
  const { rundown, item } = await seedItem(`Item-${uid()}`, "PREVIEW FIRST");
  await openItem(control, rundown, item);

  const frame = control.frameLocator("iframe");
  await expect(frame.getByText("PREVIEW FIRST")).toBeVisible();

  await autoformField(control, "Line 1").fill("PREVIEW SECOND");
  await expect(frame.getByText("PREVIEW SECOND")).toBeVisible();
});

test("TAKE plays a saved item to program with on-air indicators", async ({ control, renderer }) => {
  const { rundown, item } = await seedItem(`Item-${uid()}`, "ON AIR TEXT");
  await openItem(control, rundown, item);

  await expect(renderer.locator("[data-phase]")).toHaveCount(0);

  await take(control);

  await expect(renderer.getByText("ON AIR TEXT")).toBeVisible();
  await expect(renderer.locator("[data-phase='on']")).toBeVisible();
  // Rundown row badge + inspector ON AIR badge.
  await expect(rowByName(control, item)).toContainText("AIR");
  await expect(control.getByText("ON AIR", { exact: true })).toBeVisible();
});

test("live edit pushes new props to the on-air graphic without replaying the intro", async ({ control, renderer }) => {
  const { rundown, item } = await seedItem(`Item-${uid()}`, "ORIGINAL TEXT");
  await openItem(control, rundown, item);
  await take(control);
  await expect(renderer.getByText("ORIGINAL TEXT")).toBeVisible();
  await expect(renderer.locator("[data-phase='on']")).toBeVisible();

  await liveEditSwitch(control).click();
  await expect(liveEditSwitch(control)).toHaveAttribute("aria-checked", "true");

  await autoformField(control, "Line 1").fill("LIVE EDITED TEXT");
  await expect(renderer.getByText("LIVE EDITED TEXT")).toBeVisible();
  // Never re-ran the intro: phase must stay `on` (an update, not a re-play).
  await expect(renderer.locator("[data-phase='on']")).toBeVisible();
  await expect(renderer.getByText("LIVE EDITED TEXT")).toBeVisible();
  await expect(renderer.locator("[data-phase='in']")).toHaveCount(0);
});

test("UPDATE pushes new props to the on-air graphic", async ({ control, renderer }) => {
  const { rundown, item } = await seedItem(`Item-${uid()}`, "BEFORE UPDATE");
  await openItem(control, rundown, item);
  await take(control);
  await expect(renderer.getByText("BEFORE UPDATE")).toBeVisible();
  await expect(renderer.locator("[data-phase='on']")).toBeVisible();

  await autoformField(control, "Line 1").fill("AFTER UPDATE");
  await updateButton(control).click();
  await expect(renderer.getByText("AFTER UPDATE")).toBeVisible();
  await expect(renderer.locator("[data-phase='on']")).toBeVisible();
  await expect(updateButton(control)).toBeVisible();
});

test("STOP animates the graphic out and clears the layer", async ({ control, renderer }) => {
  const { rundown, item } = await seedItem(`Item-${uid()}`, "TO BE STOPPED");
  await openItem(control, rundown, item);
  await take(control);
  await expect(renderer.getByText("TO BE STOPPED")).toBeVisible();
  await expect(renderer.locator("[data-phase='on']")).toBeVisible();

  await stopButton(control).click();

  // Graceful out with a live renderer: exit animation runs (~500ms) and the
  // renderer signals outComplete, so the layer is removed well under the 1500ms
  // outTimeoutMs force-remove fallback. If this ever regresses to the force
  // path the layer would linger the full timeout and this assertion fails.
  await expect(renderer.locator("[data-phase]")).toHaveCount(0, { timeout: 1000 });
  await expect(renderer.getByText("TO BE STOPPED")).toHaveCount(0);
  await expect(rowByName(control, item)).not.toContainText("AIR");
  // Not on air anymore → STOP is disabled.
  await expect(stopButton(control)).toBeDisabled();
});

test("STOP with no renderer connected removes the layer immediately", async ({ control }) => {
  // No `renderer` fixture: nothing is watching program, so there's nobody to
  // run the exit animation or signal outComplete. The server should remove the
  // layer right away instead of parking it in `out` for outTimeoutMs.
  const { rundown, item } = await seedItem(`Item-${uid()}`, "NO RENDERER STOP");
  await openItem(control, rundown, item);

  await take(control);
  await expect(control.getByText("ON AIR", { exact: true })).toBeVisible();

  await stopButton(control).click();

  // Removed immediately (≪ 1500ms outTimeoutMs) → on-air badge clears fast.
  await expect(control.getByText("ON AIR", { exact: true })).toHaveCount(0, { timeout: 1000 });
  await expect(rowByName(control, item)).not.toContainText("AIR");
  await expect(stopButton(control)).toBeDisabled();
});

test("ad-hoc play from the palette works without a saved item", async ({ control, renderer }) => {
  await templateTile(control, "Lower Third").click();
  await expect(control.getByRole("button", { name: /SAVE AS ITEM/ })).toBeVisible();

  await autoformField(control, "Line 1").fill("AD HOC PERSON");
  await take(control);

  await expect(renderer.getByText("AD HOC PERSON")).toBeVisible();
  await expect(renderer.locator("[data-phase='on']")).toBeVisible();
  // No saved item → no rundown row badge for it.
  await expect(control.getByTestId("rundown-item").filter({ hasText: "AD HOC" })).toHaveCount(0);
});

test("bug template renders its custom control instead of the generated form", async ({ control }) => {
  await templateTile(control, "Bug").click();

  // The custom clock-sync button replaces the generated showClock switch.
  await expect(control.getByRole("button", { name: /CLOCK/ })).toBeVisible();
  await expect(liveEditSwitch(control)).toHaveCount(1);

  await control.getByRole("button", { name: /SYNC CLOCK/ }).click();
  await expect(control.getByRole("button", { name: "CLOCK ON" })).toBeVisible();
});

test("renderer reconnect restores an on-air graphic without replaying the intro", async ({ control, renderer }) => {
  const { rundown, item } = await seedItem(`Item-${uid()}`, "SURVIVES RELOAD");
  await openItem(control, rundown, item);
  await take(control);
  await expect(renderer.getByText("SURVIVES RELOAD")).toBeVisible();
  await expect(renderer.locator("[data-phase='on']")).toBeVisible();

  // Simulate OBS refreshing the browser source (design doc §16).
  await renderer.reload();

  await expect(renderer.getByText("SURVIVES RELOAD")).toBeVisible();
  await expect(renderer.locator("[data-phase='on']")).toBeVisible();
  await expect(renderer.locator("[data-phase='in']")).toHaveCount(0);
});

test("number keys select rundown rows", async ({ control }) => {
  const r = await api.rundowns.create(`RD-${uid()}`);
  const nameA = `ItemA-${uid()}`;
  const nameB = `ItemB-${uid()}`;
  await api.items.create(r.id, "lower-third", nameA, { primary: "A", secondary: "s" });
  await api.items.create(r.id, "lower-third", nameB, { primary: "B", secondary: "s" });
  await control.reload();

  await selectTreeItem(control, r.name);
  await rowByName(control, nameB).click();
  await expect(control.getByPlaceholder("Instance name")).toHaveValue(nameB);

  await blurActiveElement(control);
  await control.keyboard.press("1");

  await expect(control.getByPlaceholder("Instance name")).toHaveValue(nameA);
});

test("Backspace stops the selected on-air item", async ({ control, renderer }) => {
  const { rundown, item } = await seedItem(`Item-${uid()}`, "STOP VIA KEY");
  await openItem(control, rundown, item);
  await take(control);
  await expect(renderer.getByText("STOP VIA KEY")).toBeVisible();
  await expect(renderer.locator("[data-phase='on']")).toBeVisible();

  await blurActiveElement(control);
  await control.keyboard.press("Backspace");

  await expect(renderer.getByText("STOP VIA KEY")).toBeHidden({ timeout: 3000 });
});
