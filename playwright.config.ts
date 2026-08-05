import { defineConfig, devices } from "@playwright/test";
import { BASE_URL, PORT } from "./e2e/config";

/**
 * E2E suite. One shared server (webServer below) on a fresh `.e2e-data` DB
 * per run; tests run serially (workers=1) because the rundown library AND
 * the `program` channel are shared server state — parallel specs would
 * clobber each other's on-air graphics.
 */
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 30_000,
  expect: { timeout: 8_000 },
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Renderer/control both open real WebSockets; make failures debuggable.
    contextOptions: { serviceWorkers: "block" },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `bun run e2e/serve.ts --port ${PORT}`,
    url: `${BASE_URL}/rpc/system/health`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
