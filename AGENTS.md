# AGENTS.md — hydra-gfx

Operating context for agents working in this repo. README.md has the public
overview; this file is the working knowledge a maintainer/agent needs to
avoid re-deriving the hard-won details.

## Ground-truth documents

- **`SPEC.md`** — the design document ("the spec"). Sections are referenced
  as `§N` all over code comments and REMAINING_WORK.md. Read it before
  touching architecture-adjacent code.
- **`REMAINING_WORK.md`** — gap analysis against the spec. **Treat as a
  starting point, not gospel**: it's a snapshot and is already partially
  stale — drag-and-drop reorder/folder-nesting for the library tree has since
  been implemented (commits `d66585f`, `1bc18c1`). Verify every claim against
  the current code before acting on it.
- **`README.md`** — what the app is and the monorepo layout (don't duplicate
  its prose here).

## Explore with CodeGraph FIRST

This repo is indexed (`.codegraph/` exists at the root). Before reading
files, grepping, or dispatching a "find the code for X" sub-agent, use
CodeGraph — it returns verbatim line-numbered source, the call path between
symbols (including dynamic-dispatch hops like React re-renders that grep
can't follow), and a blast-radius summary of what depends on a symbol:

- **MCP tool:** `codegraph_explore` (mounted at `xd://mcp__codegraph_explore`).
- **Shell (always works):** `codegraph explore "<symbols or question>"`.

One call usually answers the whole question; don't re-verify CodeGraph's AST
results with grep. When a CodeGraph response starts with a "…edited since the
last index sync…" banner, read those specific files directly; the rest are
fresh.

## Commands

| Command | What it does |
|---|---|
| `bun run dev` / `bun run server` | Run the server from source (`apps/server/src/index.ts`). |
| `bun run typecheck` | Type-check the whole workspace via TS project references (8 packages). |
| `bun run build:web` | **Build ONLY `apps/control` + `apps/renderer`.** This is the build that matters for serving. |
| `bun run build` | Builds **every** app, including `apps/desktop` → runs `tauri build`. Slow, needs the Rust toolchain, and is NOT needed for server/web work. Prefer `build:web`. |
| `bun run test:e2e` | `build:web` + Playwright E2E suite. The one command for frontend verification. |
| `bunx playwright test` | Run the E2E suite **without** rebuilding — only use when dist is already current. |

**Critical rebuild rule:** the server runs straight from `apps/server/src`
(no build step — server changes are live on restart). But the control panel
and renderer are served from their **`dist` folders** (`apps/control/dist`,
`apps/renderer/dist`). A frontend (or `packages/templates`, which the
renderer compiles in) change is NOT visible in the served app or to E2E until
you run `bun run build:web`.

Ports: default `9350`; the E2E harness uses `9360` (loopback-only).

## E2E testing (Playwright)

Infra lives in `e2e/` + `playwright.config.ts`:

- `e2e/serve.ts` — boots the server on a **fresh `.e2e-data` SQLite DB** per
  run, loopback-only, port 9360. The Playwright `webServer` runs it.
- `e2e/helpers.ts` — REST client against the real `/api/*` OpenAPI surface
  (so test setup doubles as a live check that the documented external-producer
  API works), per-test **fixtures** (`control` page at `/`, `renderer` page at
  `/render/program` — the exact OBS entrypoint), and UI helper locators.
- Specs: `control`, `library` (+ `library-drag`), `playout`, `renderer`, `feeds`.

Rules and gotchas (do not "fix" these away):

- **Serial:** `workers: 1`, `fullyParallel: false`. The rundown library AND
  the `program` channel are shared server state; the channel is a single-writer
  playout surface where parallel tests would clobber each other's on-air
  graphics.
- **Seeding then reload:** tests seed folders/rundowns/items via REST, then
  `control.reload()`. The panel's TanStack Query refetches library data only on
  mount/focus (single-writer by design, §1.2) — seeding behind its back without
  a reload races the in-flight fetch. `openItem()` in `playout.spec.ts` does
  this; keep the pattern.
- **`e2e/serve.ts` must use a dynamic `await import(...)`** for the server, NOT
  a static import. ESM hoists static imports, which boots the server reading
  *default* env (port 9350, `./data`) before the test env vars are set — a
  persistent footgun that once silently served stale state.
- **Selectors depend on small app affordances:** Tree nodes expose
  `role="treeitem"`; the confirmation dialog exposes `role="dialog"` +
  `aria-modal`; rundown rows carry `data-testid="rundown-item"`; the inspector's
  live-edit is the sole `role="switch"`. If you refactor those UI primitives,
  update the E2E helpers too.

## Playout lifecycle — the contract (fragile, already fixed once)

Server (`apps/server/src/playout/`): `play` → phase `in` → (inDurationMs or
600ms default) → `on`; `update` swaps props keeping the same `runId`/phase
(no intro replay); `stop` → phase `out` + arms `outTimeoutMs`; the renderer
signals `outComplete` → server removes the layer; `outTimeoutMs` is the
force-remove fallback for a wedged renderer.

**Recent behavioral fix (do not regress — covered by 2 E2E tests):**

1. **Graceful `out` requires the template's exit transition to call
   `signalOutComplete()`.** The lower-third/bug templates do this on
   `transitionend`. **Tailwind v4 animates `translate-y-*` via the CSS
   `translate` property, NOT `transform`** — `transitionend.propertyName` is
   `"translate"`. Any new template's exit animation must check the actual
   transitioned property (lower-third checks `transform || translate`; bug
   checks `opacity`). If a template fails to signal, the layer lingers the
   full `outTimeoutMs` and STOP appears dead.
2. **No renderer watching → STOP removes immediately.** `Channel.stop(layer,
   runOutAnimation)` with no renderer subscribed to the channel force-removes
   at once instead of parking in `out`. Renderer presence is
   `Hub.hasRendererOnChannel` (only `role: "renderer"` clients subscribed to
   the channel topic — control panels don't count). Don't remove this; the
   point of `outTimeoutMs` is a connected-but-wedged renderer, not "nobody
   watching."
3. **LayerHost signals `outComplete` immediately when it mounts into an
   already-`out` layer** (a renderer that joins mid-exit has no animation to
   replay — it jumps to match server state, §10/§16).

Tests that lock this in: `playout.spec.ts` "STOP animates the graphic out…"
(asserts removal within 1000ms — well under the 1500ms fallback) and "STOP
with no renderer connected removes the layer immediately".

## Landed fixes — don't re-introduce

- **Rename invalidation:** `InspectorPanel.updateItem` invalidates the
  `listByRundown` query and re-syncs the selection on success. Previously a
  rename persisted in the DB but the panel showed the stale name (E2E
  `library.spec.ts` "renaming an item…" covers it).
- `Dialog` and `RundownPanel` carry the test/a11y affordances listed above.

## Moving parts (brief map)

- `apps/server/src/rpc/router.ts` implements the contract in
  `packages/protocol/src/contract.ts` (oRPC `/rpc` + OpenAPI `/api`).
- `apps/server/src/ws/hub.ts` — WS pub/sub, connection registry (feeds the
  control panel's status strip via `system.connections`), preview-channel GC.
- `apps/server/src/db/` — Kysely over `bun:sqlite`, migrations embedded in
  TS (they must survive `bun build --compile`).
- `apps/control/src/` — `library/`, `rundown/`, `inspector/` panels;
  `store/uiStore.ts` (Zustand) holds selection/live-edit/preview-channel;
  `ws/hooks.ts` (Zustand-style `useSyncExternalStore` over the WS socket).
- `apps/renderer/src/` — `ws-client.ts` (reconnect + resubscribe + snapshot
  reconcile), `RendererRoot`/`LayerHost`/`ErrorBoundary`.
- `packages/templates/src/` — each template is `manifest.ts` (server-safe,
  no React) + `component.tsx` + optional `control.tsx`; registries
  `registry.manifests.ts` (server) vs `registry.client.ts` (React apps).
- Dependency rule: `packages/protocol` imports nothing; `server` imports
  template **manifests** only, never components (ESLint-enforced boundary).

## Out-of-scope / seams (per spec §1.2/§17)

Multi-operator locking, dynamic (runtime-loaded) templates, timeline
automation, auth, NDI/SDI output, prop↔feed bindings, feed catalog UI, pull
adapters, playout log, recording-friendly renderer. Some have explicit seams
already (e.g. `data.*` routes + `useDataFeed` exist for prop↔feed bindings).
Confirm current state in code/REMAINING_WORK.md before assuming any of these
are absent.
