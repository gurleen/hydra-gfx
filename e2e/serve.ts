/**
 * Boots the hydra-server (and only the server) for E2E. The server serves
 * the built control/renderer SPAs from their dist folders, so `test:e2e`
 * builds those first (see root package.json).
 *
 * The repo root also builds apps/desktop (a Tauri bundle) via the plain
 * `build` script — that never runs here. `test:e2e` uses `build:web`.
 */
import { rmSync } from "node:fs";
import { join } from "node:path";
import { PORT } from "./config";

const dataDir = join(process.cwd(), ".e2e-data");
rmSync(dataDir, { recursive: true, force: true });

process.env.HYDRA_PORT = String(PORT);
process.env.HYDRA_DATA_DIR = dataDir;
// Loopback only: the harness drives everything over 127.0.0.1, and binding
// 0.0.0.0 would trigger the macOS firewall prompt. Production bind is
// exercised manually per the design doc (§2/§14).
process.env.HYDRA_LOCALHOST_ONLY = "1";

// Dynamic import, NOT a static one: ESM hoists static imports, which would
// boot the server (reading default env) before the assignments above ran.
// The server's index runs main(); Bun.serve keeps the process alive until
// Playwright terminates us (SIGTERM → graceful shutdown in index.ts).
await import("../apps/server/src/index.ts");

