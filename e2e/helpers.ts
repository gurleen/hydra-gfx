import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { BASE_URL } from "./config";

export { expect };

const API = `${BASE_URL}/api`;

export const uid = (): string => Math.random().toString(36).slice(2, 8);

// ---------------------------------------------------------------------------
// REST (OpenAPI) client. This is the same surface external producers are told
// to use (design doc §8.1/§11) — using it for setup doubles as a live check
// that the documented REST endpoints actually exist and validate.
// ---------------------------------------------------------------------------
async function req(method: string, path: string, body?: unknown): Promise<any> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : undefined;
}

export const api = {
  folders: {
    create: (name: string, parentId: string | null = null) => req("POST", "/library/folders", { name, parentId }),
    list: () => req("GET", "/library/folders"),
  },
  rundowns: {
    create: (name: string, folderId: string | null = null) => req("POST", "/library/rundowns", { name, folderId }),
    list: () => req("GET", "/library/rundowns"),
  },
  items: {
    create: (rundownId: string, templateId: string, name: string, props: Record<string, unknown>) =>
      req("POST", "/library/items", { rundownId, templateId, name, props, layerOverride: null }),
    listByRundown: (rundownId: string) => req("GET", `/library/rundowns/${rundownId}/items`),
  },
  playout: {
    clear: (channelId: string) => req("POST", "/playout/clear", { channelId, hard: true }),
    channels: () => req("GET", "/playout/channels"),
  },
  data: {
    publish: (feedId: string, data: unknown) => req("POST", `/data/${feedId}`, { data }),
    get: (feedId: string) => req("GET", `/data/${feedId}`),
  },
};

// ---------------------------------------------------------------------------
// Fixtures. `control` loads the SPA; `renderer` points at /render/program —
// the exact browser-source entry OBS would use. Both live in the same context.
// ---------------------------------------------------------------------------
export const test = base.extend<{ control: Page; renderer: Page }>({
  control: async ({ context }, use) => {
    const page = await context.newPage();
    await page.goto("/");
    await use(page);
  },
  renderer: async ({ context }, use) => {
    const page = await context.newPage();
    await page.goto("/render/program");
    await use(page);
  },
});

// ---------------------------------------------------------------------------
// UI helpers — the control panel's panels are plain divs, so these target the
// few things with real semantics: buttons, treeitems, the switch, the dialog.
// ---------------------------------------------------------------------------
export const rundownRows = (page: Page): Locator => page.getByTestId("rundown-item");
export const rowByName = (page: Page, name: string): Locator => rundownRows(page).filter({ hasText: name });

export function templateTile(page: Page, name: string): Locator {
  return page.getByRole("button", { name: new RegExp(name) }).first();
}

export async function selectTreeItem(page: Page, label: string): Promise<void> {
  await page.getByRole("treeitem").filter({ hasText: label }).click();
}

export async function selectItem(page: Page, itemName: string): Promise<void> {
  await rowByName(page, itemName).click();
}

/** Locate an autoform field by its schema `meta().label` (e.g. "Line 1"). */
export function autoformField(page: Page, label: string): Locator {
  return page.locator("label").filter({ hasText: label }).locator("input").first();
}

export async function take(page: Page): Promise<void> {
  await page.getByRole("button", { name: "TAKE", exact: true }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "TAKE", exact: true }).click();
}

export const stopButton = (page: Page): Locator => page.getByRole("button", { name: "STOP", exact: true });
export const updateButton = (page: Page): Locator => page.getByRole("button", { name: "UPDATE", exact: true });
export const liveEditSwitch = (page: Page): Locator => page.getByRole("switch");

export async function blurActiveElement(page: Page): Promise<void> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.());
}
