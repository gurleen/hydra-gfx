import { api, expect, test } from "./helpers";

test.beforeEach(async () => {
  await api.playout.clear("program");
});

test("renderer index lists channels with working copy-URL buttons", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "http://127.0.0.1:9360" });
  await page.goto("/render");

  await expect(page.getByText("Hydra/GFX Renderer")).toBeVisible();
  await expect(page.getByText("Program", { exact: true })).toBeVisible();
  await expect(page.getByText("/render/program")).toBeVisible();

  await page.getByRole("button", { name: "Copy URL" }).click();
  await expect(page.getByText("Copied!")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("http://127.0.0.1:9360/render/program");
});

test("renderer channel page connects and renders nothing when the channel is empty", async ({ renderer }) => {
  // The connection badge disappears once the renderer's WebSocket is open.
  await expect(renderer.getByText(/hydra:/)).toBeHidden();
  await expect(renderer.locator("[data-phase]")).toHaveCount(0);
});
