import { expect, test } from "./helpers";

test("loads the control panel with header, panels, and a healthy server status", async ({ control }) => {
  await expect(control.getByText(/HYDRA/).first()).toBeVisible();
  await expect(control.getByText("Library", { exact: true })).toBeVisible();
  await expect(control.getByText("Rundown", { exact: true })).toBeVisible();
  await expect(control.getByText("Inspector", { exact: true })).toBeVisible();
  await expect(control.getByText("Templates", { exact: true })).toBeVisible();
  // Status strip: SERVER turns OK once the panel's WebSocket is open.
  await expect(control.getByText("OK", { exact: true })).toBeVisible();
});

test("template palette lists both shipped templates", async ({ control }) => {
  await expect(control.getByRole("button", { name: /Lower Third/ })).toBeVisible();
  await expect(control.getByRole("button", { name: /Bug/ })).toBeVisible();
});

test("empty state prompts appear before anything is selected", async ({ control }) => {
  await expect(control.getByText("Select an item or a template.")).toBeVisible();
  await expect(control.getByText("Select a rundown from the library.")).toBeVisible();
});
