
# Hydra/GFX

A broadcast graphics playout application. Graphics are authored as React
components, registered as **templates**, instantiated into **rundowns**, and
played out to one or more **channels**. A channel is rendered by a browser
page (the **renderer**) designed to be captured by OBS, vMix, or any
browser-source-capable production tool. An operator drives everything from a
**control panel**: previewing graphics, taking them to air, updating them
live, and stopping them.

Think CasparCG's HTML template model crossed with a purpose-built control
surface — typechecked end to end, from template props through RPC calls and
WebSocket messages down to persisted data.

## How it's put together

Three runtime pieces, one source of truth:

- **`apps/server`** (Bun) — the only stateful process. Owns the playout
  engine, a WebSocket hub for pub/sub fan-out, SQLite persistence, and an
  oRPC API served both as a fast typed RPC surface and as plain REST +
  OpenAPI for external producers.
- **`apps/control`** (React) — the operator's control panel: library tree,
  rundown, template inspector with an auto-generated prop form, live WYSIWYG
  preview.
- **`apps/renderer`** (React) — the dumb, reconnect-safe surface OBS
  actually captures at `/render/:channelId`. Same code path as the control
  panel's preview pane, so preview is true WYSIWYG.

The control panel and renderer are both just clients of the server over
oRPC + WebSocket — nothing meaningful lives anywhere else, which is what
lets the server run headless (no Tauri) on a machine-room box.

`apps/desktop` wraps all of this in a Tauri v2 shell: it spawns the server
as a sidecar process, waits for it to report healthy, and opens a window
pointed at its own HTTP server. One origin, one code path, whether or not
Tauri is involved.

## Monorepo layout

```
apps/
  server/     Bun sidecar — oRPC router, WS hub, playout engine, SQLite
  control/    Control panel SPA
  renderer/   Renderer SPA
  desktop/    Tauri shell (Rust) + tauri.conf.json
packages/
  protocol/       The contract: Zod schemas, oRPC contract, WS message types
  template-kit/   Template authoring SDK (defineTemplate, lifecycle hooks)
  templates/      The graphics library — each template is a manifest + component
  autoform/       Schema → form generator, used by the inspector and by
                   templates' own custom controls
  ui/             Design-system primitives (Button, Panel, Tally, Dialog, …)
  config/         Shared tsconfig, eslint config, and design tokens
```

`protocol` sits at the bottom of the dependency graph and imports nothing
else — every wire shape (RPC input/output, WebSocket messages, DB payload
columns, template props) is a `z.infer` of a schema defined there or in a
template's manifest. Nothing is hand-duplicated.

The server never imports a template's React component, only its manifest
(schema + metadata) — enforced by an ESLint boundary rule — so the server
bundle stays React-free.

## Getting started

Requires [Bun](https://bun.sh).

```sh
bun install
bun run typecheck        # across every package
bun run --cwd apps/server dev
bun run --cwd apps/control dev     # http://localhost:5173, proxied to the server
bun run --cwd apps/renderer dev    # http://localhost:5174
```

In production the server serves both apps' built static output directly —
`bun run build` builds everything, then `bun run --cwd apps/server start`
is the whole app on one port (default `9350`). Point an OBS browser source
at `http://<host>:9350/render/program`.

## Authoring a template

A template is a folder under `packages/templates/src/`: a `manifest.ts`
(Zod prop schema + metadata, no React — this is what the server sees), a
`component.tsx` (the graphic itself), and an `index.ts` binding the two
together. See `packages/templates/src/lower-third` for a minimal example,
or `bug` for one with a custom control component instead of the
auto-generated form.

## Status

The core loop works end to end: author a template, play/update/stop it
from the control panel or from `curl` against the plain-REST API, watch it
render live in OBS. Not built yet: prop↔feed bindings, dynamic
(non-compiled-in) template loading, auth, and a playout event log — all
called out as explicit v1 non-goals with a seam left for them.
