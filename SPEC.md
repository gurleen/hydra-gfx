# Hydra / GFX — Design Document

**Status:** Draft v1
**Stack:** React, Tailwind, oRPC, Bun, Tauri, SQLite
**Author:** —
**Date:** August 2026

---

## 1. Overview

Hydra/GFX is a broadcast graphics playout application. Graphics are authored as React components, registered as *templates*, instantiated into *rundowns*, and played out to one or more *channels*. A channel is rendered by a browser page (the *renderer*) designed to be captured by OBS, vMix, or any browser-source-capable production tool. An operator drives everything from a *control panel*: previewing graphics, taking them to air, updating them live, and stopping them.

The rough shape is CasparCG's HTML template model crossed with a purpose-built control surface, with the entire pipeline typechecked end to end: template props, RPC calls, WebSocket messages, and persisted data all derive from the same Zod schemas.

### 1.1 Goals

- Templates are plain React components with a Zod prop schema. Writing a new graphic should feel like writing any other component.
- One control panel drives N renderer pages. Renderers are dumb, reconnect-safe, and reachable from outside the app (OBS on the same machine or another machine on the LAN).
- Control UI for a template is auto-generated from its prop schema, with an escape hatch for fully custom control components.
- Rundowns hold saved instances of templates and are organized in a folder tree.
- Live updates: props of an on-air graphic can be changed and the renderer applies them without re-triggering the intro animation.
- Every wire boundary (HTTP, WebSocket) is typechecked from a single shared protocol package.
- Ships as a Tauri desktop app, but the server also runs standalone (headless) for machine-room installs.
- The data side leaves a clean seam for external producers: outside apps can push data feeds that templates subscribe to (scoreboards, clocks, tickers).

### 1.2 Non-goals (v1)

- Multi-operator concurrency control. The design assumes one operator; the pub/sub architecture doesn't preclude multiple control panels, but there is no locking, presence, or conflict resolution.
- Dynamic template loading. Templates compile into the app as a monorepo package. Section 14 sketches the migration path to runtime-loaded bundles.
- Timeline/sequence automation (auto-advance rundowns, timed takes). The rundown is a manually-driven list in v1.
- Auth. The server binds to the LAN unauthenticated. Acceptable for a closed production network; revisit before anything faces a hostile network.
- NDI/SDI output, in-app compositing, or video playback management. OBS owns the video plane; Hydra owns the graphics plane.

### 1.3 Glossary

| Term | Meaning |
|---|---|
| **Template** | A registered graphic: React component + Zod prop schema + metadata. Compiled into the app. |
| **Instance** (rundown item) | A saved configuration of a template: a props payload with a name, living inside a rundown. |
| **Rundown** | An ordered list of instances. Lives in a folder. |
| **Channel** | A named output surface. One renderer page displays one channel. `program` is the default; `preview:*` channels are ephemeral. |
| **Layer** | A z-ordered slot within a channel. One graphic per layer; playing on an occupied layer replaces it. |
| **Run** | A single on-air occurrence of an instance (or ad-hoc props) on a channel+layer. Has a `runId` and a lifecycle phase. |
| **Phase** | Lifecycle state of a run: `in` → `on` → `out` → (removed). |
| **Data feed** | A keyed, server-held blob of JSON that external producers can update and templates can subscribe to. |

---

## 2. System Architecture

Three runtime pieces, one source of truth:

```mermaid
flowchart TB
    subgraph tauri["Tauri app"]
        shell["Tauri (Rust)<br/>window + tray"]
        server["hydra-server (Bun)<br/>oRPC (HTTP) · WebSocket hub<br/>static assets · SQLite<br/>playout engine"]
        control["Control panel<br/>(React SPA)"]

        shell -- "spawns / supervises" --> server
        shell -- "webview loads<br/>http://127.0.0.1:9350" --> control
        control <-- "oRPC + WS" --> server
    end

    server -- "binds 0.0.0.0:9350" --- lan(("LAN /<br/>localhost"))

    subgraph clients["External clients"]
        obs1["OBS browser source<br/>/render/program"]
        obs2["OBS on another PC<br/>/render/program"]
        ext["External data publisher<br/>(REST/WS)"]
    end

    lan --> obs1
    lan --> obs2
    ext --> lan
```

Key property: **the server is the only stateful process.** The control panel and renderer are both clients of it. The Tauri shell is a thin supervisor — it spawns the server sidecar, opens a webview pointed at the control panel URL, and handles OS integration (tray, autostart, single-instance). Nothing of consequence lives in Rust, which keeps the whole app hackable in TypeScript and means the server runs identically without Tauri (`bun run apps/server` on a headless box).

### 2.1 Why the server owns playout state

The renderer must survive OBS refreshing the browser source, the control panel restarting, and network blips. That rules out control-panel-to-renderer peer messaging. Instead:

1. All playout commands (play/update/stop) go operator → server via oRPC.
2. The server mutates authoritative channel state and broadcasts it over WebSocket to every subscriber of that channel.
3. A renderer that (re)connects requests a snapshot and reconciles. A graphic that was on air before an OBS refresh comes back in its `on` phase, no intro animation replayed.

The control panel's preview pane is just another renderer subscribed to an ephemeral channel, so preview is true WYSIWYG — same code path, same component, same server.

---

## 3. Monorepo Layout

Bun workspaces. Everything TypeScript except the thin Tauri crate.

```
hydra/
├── apps/
│   ├── server/            # Bun sidecar: oRPC router, WS hub, playout engine, SQLite
│   ├── control/           # Control panel SPA (React + Tailwind)
│   ├── renderer/          # Renderer SPA (React, transparent bg, no chrome)
│   └── desktop/           # Tauri shell (Rust) + tauri.conf.json
├── packages/
│   ├── protocol/          # THE contract: Zod schemas, oRPC contract, WS message types
│   ├── template-kit/      # Template authoring SDK: defineTemplate, lifecycle hooks
│   ├── templates/         # The graphics library (each template = manifest + component)
│   ├── ui/                # In-house UI library (provided later; treated as a black box)
│   └── config/            # Shared tsconfig, eslint, tailwind preset
├── package.json
└── turbo.json             # or plain bun scripts; task graph is small
```

Dependency direction (enforced, no cycles):

```
protocol  ←  template-kit  ←  templates
   ↑              ↑              ↑
   └── server ────┘              │
   └── control ──────────────────┤
   └── renderer ─────────────────┘
```

`protocol` imports nothing from the other packages and contains no React. `server` imports template **manifests** (schemas/metadata) but never template **components** — see §6.1 for how a template splits into the two.

TypeScript project references across the workspace so `bun run typecheck` at the root verifies every boundary, matching the project-reference setup already proven out in prior monorepos.

---

## 4. Technology Choices

### 4.1 RPC: oRPC (over tRPC)

Both would work for the control-panel↔server path. oRPC wins on the requirements that extend past that path:

- **OpenAPI generation is first-class.** The future-expansion requirement — outside apps publishing data into Hydra — means non-TypeScript clients: Python scripts, Bitfocus Companion's generic HTTP module, Stream Deck plugins, a stats scraper. oRPC generates an OpenAPI spec from the same contract the typed client uses, so external producers get documented plain-REST endpoints for free. tRPC's OpenAPI story is third-party (`trpc-to-openapi`) and historically lags major versions.
- **Contract-first option.** The oRPC contract can live in `packages/protocol` with zero server imports, which keeps the dependency graph clean: clients depend on the contract, the server *implements* it. tRPC's `AppRouter` type export pulls the router (and transitively server code) into client typechecking; it works, but the contract-as-artifact model fits the protocol-package architecture better.
- **Standard Schema native.** oRPC consumes Zod 4 schemas directly via the Standard Schema interface, and those same schemas drive the auto-generated control UI (§7). One schema, three consumers.
- **Runs on a plain fetch handler**, which is exactly what `Bun.serve` wants. No adapter layer.

What tRPC would have bought: a larger ecosystem and more battle-testing. The mitigation is architectural rather than a bet on oRPC's longevity: because every schema and the contract live in `packages/protocol` and clients touch only generated hooks, swapping RPC libraries later is contained to the contract-definition and client-setup files.

oRPC is used for request/response only (queries, mutations). Realtime fan-out deliberately does **not** use oRPC's event iterators — see §4.2.

### 4.2 Realtime: a dedicated WebSocket channel

Playout state fan-out has different needs than RPC: many subscribers per topic, server-initiated pushes at potentially high frequency (a clock feed ticking 10×/sec), client-role awareness (renderer vs. controller), and renderer→server signals (`outComplete`) that aren't request/response.

So: a single WS endpoint (`/ws`) on `Bun.serve`'s native WebSocket support, speaking a protocol of Zod discriminated unions defined in `packages/protocol`. Bun's pub/sub (`ws.subscribe(topic)` / `server.publish(topic, msg)`) maps directly onto channel and feed topics, and it's fast enough that per-message JSON stringify is the only real cost.

Typechecking is preserved without oRPC's involvement: both ends parse with the same `ServerMessage`/`ClientMessage` schemas, and a tiny `TypedSocket` wrapper in `protocol` gives `send()`/`onMessage()` the right types. SSE via oRPC event iterators was considered and rejected: one-directional, awkward for the renderer's upstream signals, and connection-per-subscription where WS multiplexes topics over one socket.

### 4.3 The rest

| Concern | Choice | Notes |
|---|---|---|
| Runtime | Bun | Per requirements. `Bun.serve` for HTTP+WS, `bun:sqlite` for storage, `bun build --compile` for the sidecar binary. |
| Validation/types | Zod 4 | Single schema source for props, RPC, WS, and DB payload columns. `z.toJSONSchema` feeds the control-UI generator. |
| DB access | Kysely + `bun:sqlite` dialect | Typed query builder, no codegen step, plays well with hand-managed migrations. Familiar from prior projects. |
| Client state | TanStack Query (via oRPC's TanStack integration) for server data; Zustand for local UI state | Playout state arrives over WS and is written into a Zustand store, not Query — it's push-shaped, not fetch-shaped. |
| Styling | Tailwind, preset in `packages/config` | The renderer also gets Tailwind; templates may use it freely. |
| UI components | `packages/ui` | Not yet specified. The control panel codes against a narrow interface of primitives (Button, Input, Select, Tree, Dialog, Toast, Tabs); when the real library lands it either satisfies that interface or gets a thin adapter layer. **No external component library is assumed anywhere.** |
| Animation in templates | Author's choice | `template-kit` provides lifecycle primitives (§6.3); templates can animate with CSS transitions, WAAPI, GSAP, whatever. The kit doesn't impose an animation library. |

---

## 5. Domain Model

All schemas live in `packages/protocol/src/domain/`. Shown here abridged.

```ts
// protocol/src/domain/ids.ts
export const FolderId   = z.string().brand("FolderId");
export const RundownId  = z.string().brand("RundownId");
export const ItemId     = z.string().brand("ItemId");
export const TemplateId = z.string().brand("TemplateId"); // stable string, e.g. "lower-third"
export const ChannelId  = z.string().brand("ChannelId");  // "program" | "preview:<uuid>" | user-defined
export const RunId      = z.string().brand("RunId");      // uuid per take
export const FeedId     = z.string().brand("FeedId");
```

```ts
// protocol/src/domain/library.ts
export const Folder = z.object({
  id: FolderId,
  parentId: FolderId.nullable(),   // null = root
  name: z.string().min(1),
  sort: z.number(),
});

export const Rundown = z.object({
  id: RundownId,
  folderId: FolderId.nullable(),
  name: z.string().min(1),
  sort: z.number(),
  createdAt: z.number(),
  updatedAt: z.number(),
});

export const RundownItem = z.object({
  id: ItemId,
  rundownId: RundownId,
  templateId: TemplateId,
  name: z.string().min(1),          // operator-facing label, e.g. "L3: Harper — 1B"
  props: z.record(z.unknown()),     // validated against the template's schema at the edges
  layerOverride: z.number().int().nullable(), // null = template's default layer
  sort: z.number(),
});
```

`RundownItem.props` is `unknown` at the generic level by necessity — each template has its own schema. The invariants that keep this honest:

- **On write** (`items.create` / `items.update`), the server looks up the template's schema from the manifest registry and validates the payload. Invalid props never reach the DB.
- **On play**, props are validated again (defense against a template's schema having changed since the item was saved — see §6.5 on schema drift).
- **In the control panel**, the generated form is fully typed because it's produced from the same schema; `props` is only ever `unknown` in transit.

```ts
// protocol/src/domain/playout.ts
export const Phase = z.enum(["in", "on", "out"]);

export const LayerState = z.object({
  runId: RunId,
  templateId: TemplateId,
  props: z.record(z.unknown()),
  phase: Phase,
  itemId: ItemId.nullable(),  // provenance; null for ad-hoc plays
  startedAt: z.number(),
});

export const ChannelState = z.object({
  channelId: ChannelId,
  layers: z.record(z.string(), LayerState), // key: layer number as string
  rev: z.number().int(),  // monotonic revision, bumps on every mutation
});
```

`rev` lets clients cheaply discard stale/out-of-order snapshots and makes "did I miss an update" detectable after reconnect.

---

## 6. Template System

### 6.1 Authoring model

A template is a folder inside `packages/templates/src/`:

```
templates/src/lower-third/
├── manifest.ts      # schema + metadata. NO React imports. Server-safe.
├── component.tsx    # the graphic
├── control.tsx      # (optional) custom control component
└── index.ts         # binds manifest + components into a Template
```

```ts
// lower-third/manifest.ts
import { z } from "zod";
import { defineManifest } from "@hydra/template-kit/manifest";

export const manifest = defineManifest({
  id: "lower-third",
  name: "Lower Third",
  description: "Two-line name strap, bottom left",
  schema: z.object({
    primary:  z.string().default("").meta({ label: "Line 1" }),
    secondary: z.string().default("").meta({ label: "Line 2" }),
    accent: z.string().default("#c8102e").meta({ widget: "color" }),
    align: z.enum(["left", "center"]).default("left"),
  }),
  defaultLayer: 10,
  outTimeoutMs: 1500,   // server force-removes the run if the renderer
                        // doesn't signal outComplete within this window
  previews: [
    { name: "Default", props: { primary: "Jane Doe", secondary: "Reporter" } },
  ],
});
```

```tsx
// lower-third/component.tsx
import { useLifecycle, type PropsOf } from "@hydra/template-kit";
import type { manifest } from "./manifest";

export function LowerThird({ primary, secondary, accent, align }: PropsOf<typeof manifest>) {
  const { phase, signalOutComplete } = useLifecycle();
  return (
    <div
      data-phase={phase}
      onTransitionEnd={(e) => phase === "out" && e.propertyName === "transform" && signalOutComplete()}
      className="absolute bottom-16 left-16 transition-transform duration-500
                 data-[phase=in]:animate-slide-up data-[phase=out]:translate-y-[200%]"
      style={{ borderLeftColor: accent }}
    >
      <div className="text-4xl font-bold">{primary}</div>
      <div className="text-xl opacity-80">{secondary}</div>
    </div>
  );
}
```

```ts
// lower-third/index.ts
import { defineTemplate } from "@hydra/template-kit";
import { manifest } from "./manifest";
import { LowerThird } from "./component";

export default defineTemplate({ manifest, component: LowerThird });
```

Registries:

```ts
// templates/src/registry.client.ts  → imported by control + renderer
import lowerThird from "./lower-third";
import bug from "./bug";
export const templates = [lowerThird, bug /* ... */] as const;

// templates/src/registry.manifests.ts → imported by server (no React)
import { manifest as lowerThird } from "./lower-third/manifest";
import { manifest as bug } from "./bug/manifest";
export const manifests = [lowerThird, bug /* ... */] as const;
```

The manifest/component split is the load-bearing wall: the server needs schemas for validation and metadata for the API, but must never pull React into its bundle. Enforced by an ESLint boundary rule (`server` may not import from `templates` except `**/manifest` and `registry.manifests`).

### 6.2 `PropsOf` and end-to-end prop typing

`PropsOf<typeof manifest>` is `z.output<manifest["schema"]>`. The same inference gives the custom control component its typed `value`/`onChange`, gives `previews` compile-time checking against the schema, and gives the auto-form generator its field list. A template author never writes a prop type by hand.

### 6.3 Lifecycle contract

Renderer-side, a run moves through phases driven by server state:

```
play cmd ──► [in] ──(inDurationMs elapsed, or immediate)──► [on]
update cmd ──────────────────────────────────────────────► [on] (props swap, phase untouched)
stop cmd ──► [out] ──(component signals outComplete)──► removed
                └──(outTimeoutMs elapsed, server-side)──► force-removed
```

- `in → on` is a renderer-local transition: the manifest may declare `inDurationMs`, after which the phase context flips to `on`. Templates that don't care can ignore phase entirely and just animate on mount.
- `out` is where the contract has teeth. The server marks the layer `out` and broadcasts; the component runs its exit animation and calls `signalOutComplete()`; the renderer sends `outComplete { runId }` upstream; the server removes the layer and broadcasts the new state. The `outTimeoutMs` fallback guarantees a wedged or crashed renderer can't leave a zombie layer in server state.
- **Updates never re-trigger intros.** An `update` mutates `props` on the existing `LayerState`; the renderer's reconciler sees the same `runId` and re-renders the mounted component with new props. Only a new `runId` (a fresh `play`) mounts fresh.

`template-kit` exports:

```ts
useLifecycle(): { phase: Phase; signalOutComplete: () => void }
useChannelMeta(): { channelId: ChannelId; layer: number; runId: RunId }
useDataFeed<S extends ZodType>(feedId: string, schema: S): z.output<S> | undefined   // §11
```

All backed by React context provided by the renderer's layer host — components stay testable by wrapping them in a `<MockLifecycle>` from `template-kit/testing`.

### 6.4 Custom control components

When the auto-form isn't enough (a bug with a live game-clock sync button; a ticker with a reorderable headline list):

```tsx
// lower-third/control.tsx
import type { ControlProps } from "@hydra/template-kit";
import type { manifest } from "./manifest";

export function LowerThirdControl({ value, onChange, playout }: ControlProps<typeof manifest>) {
  // value: fully typed props; onChange: patch them (drives live update if on air)
  // playout: { status, play(), update(), stop() } scoped to the selected instance
  ...
}
```

A custom control replaces the generated form wholesale for that template. Middle-ground option (deliberate): a custom control can render `<AutoForm schema={...} omit={["accent"]}/>` from the control app's form package to keep the generated fields and add custom chrome around them.

### 6.5 Schema drift

Templates evolve; saved rundown items hold old props. Policy:

- All schema fields must carry `.default()` (lint-enforced in `defineManifest` at runtime: it rejects schemas with non-defaulted, non-optional keys). Parsing old props through the new schema then fills gaps instead of failing.
- On load into the control panel, items whose stored props fail `safeParse` even after defaults get a visible "needs migration" badge; the form opens pre-filled with whatever survives `.catch()`-style salvage, and saving rewrites clean props.
- Renamed/removed fields are silently dropped on next save. Good enough for v1; a real migration hook (`manifest.migrate(old: unknown): props`) is reserved in the manifest type for later.

---

## 7. Auto-generated Control UI

The generator walks the template's Zod schema and emits a form. It lives in `apps/control/src/autoform/` and maps schema nodes → field components from `packages/ui`:

| Schema node | Widget (default) | Meta overrides |
|---|---|---|
| `z.string()` | text input | `widget: "textarea" \| "color" \| "url" \| "image"` |
| `z.number()` | number input | `widget: "slider"` + `min`/`max`/`step` |
| `z.boolean()` | toggle | |
| `z.enum([...])` | select | `widget: "segmented"` |
| `z.array(T)` | list editor (add/remove/reorder rows of T's widget) | |
| `z.object({...})` | fieldset group | `meta({ group, order })` for layout |
| anything else | raw JSON editor fallback, still schema-validated on blur | |

Implementation: `z.toJSONSchema(schema, { io: "input" })` plus a parallel walk of the Zod registry for `.meta()` annotations (JSON Schema alone loses the custom keys). The generator is pure — `(schema, value, onChange) → tree of field descriptors` — with rendering separated, so it's unit-testable without React and the descriptor tree can later back other surfaces (a Companion button config UI, for instance).

Form edits are local state until the operator saves the item; if the item is currently on air, edits additionally debounce (150 ms) into `playout.update` calls — this is the "type into the box, watch the on-air lower third change" path.

---

## 8. Playout Engine (server)

In-memory, single-writer, per-channel:

```ts
class Channel {
  state: ChannelState;
  private outTimers = new Map<RunId, Timer>();

  play(cmd: PlayCmd): ChannelState        // validate props → assign RunId → set layer {phase:"in"} → bump rev → publish
  update(cmd: UpdateCmd): ChannelState    // shallow-merge or replace props on layer → bump rev → publish
  stop(cmd: StopCmd): ChannelState        // phase → "out", arm outTimeout → publish
  clear(): ChannelState                   // all layers → "out" (or hard-remove with {hard:true})
  ackOutComplete(runId: RunId): void      // remove layer, cancel timer → publish
}
```

Commands arrive via oRPC mutations (from the control panel) and are funneled through a per-channel FIFO so ordering is deterministic even if the panel fires bursts. Every mutation ends with `server.publish(topic(channelId), { type: "channelState", state })`.

Program channel state is journaled to SQLite (`channel_snapshots` table, write-behind, ~1 s debounce) so a server crash/restart can restore on-air graphics — the restored state broadcasts on the first renderer reconnect and the graphics reappear in `on` phase. Preview channels are never persisted; they're created on demand when a control-panel preview pane subscribes to a fresh `preview:<uuid>` and garbage-collected when the last subscriber disconnects (30 s grace).

### 8.1 Command surface (oRPC contract, abridged)

```ts
export const contract = oc.router({
  library: {
    folders: { list, create, rename, move, remove },
    rundowns: { list, create, rename, move, remove, duplicate },
    items: { listByRundown, create, update, reorder, remove, duplicate },
  },
  templates: {
    list: oc.output(z.array(TemplateMeta)),   // id, name, description, JSON Schema, previews, defaultLayer
  },
  playout: {
    play:   oc.input(PlayCmd).output(ChannelState),
    update: oc.input(UpdateCmd).output(ChannelState),
    stop:   oc.input(StopCmd).output(ChannelState),
    clear:  oc.input(ClearCmd).output(ChannelState),
    channels: { list, ensure },               // named channels beyond "program"
  },
  data: {                                     // §11 — external producers hit these as plain REST via OpenAPI
    publish: oc.route({ method: "POST", path: "/data/{feedId}" }).input(PublishFeed),
    get:     oc.route({ method: "GET",  path: "/data/{feedId}" }),
    list,
  },
  system: { health, info },
});
```

`templates.list` ships the JSON Schema rendering of each manifest so future non-TS clients can introspect templates. The control panel itself doesn't need it (it imports the registry directly and gets richer types), but the API stays honest for outsiders.

---

## 9. Wire Protocol (WebSocket)

Endpoint `GET /ws` (upgrade). All messages are JSON, parsed on both ends with these unions:

```ts
// protocol/src/ws.ts
export const ClientMessage = z.discriminatedUnion("type", [
  z.object({ type: z.literal("subscribe"),   topic: Topic }),      // "channel:program" | "feed:scoreboard"
  z.object({ type: z.literal("unsubscribe"), topic: Topic }),
  z.object({ type: z.literal("outComplete"), channelId: ChannelId, runId: RunId }),
  z.object({ type: z.literal("hello"), role: z.enum(["renderer", "controller", "external"]),
             clientId: z.string(), name: z.string().optional() }),
]);

export const ServerMessage = z.discriminatedUnion("type", [
  z.object({ type: z.literal("channelState"), state: ChannelState }),      // full state, always
  z.object({ type: z.literal("feedData"), feedId: FeedId, data: z.unknown(), rev: z.number() }),
  z.object({ type: z.literal("serverInfo"), version: z.string(), startedAt: z.number() }),
]);
```

Design notes:

- **Full channel state per message, not diffs.** Channel state is small (a handful of layers × a props object); diffing buys nothing and reconnect/reconcile logic collapses to "replace store if `rev` is newer." Feeds that get large later can move to a patch scheme behind the same `feedData` type without touching channel logic.
- Heartbeat via WS-level ping/pong (Bun handles frames natively); clients reconnect with capped exponential backoff (0.5 s → 8 s) and resubscribe from their own subscription list, then reconcile on the snapshot each subscription immediately receives.
- `serverInfo.startedAt` doubles as an epoch marker: a renderer seeing a new epoch knows the server restarted and any `outComplete` it owed is moot.
- The connection registry (who's connected, role, name, subscriptions) feeds a control-panel status strip: "Program renderer: connected (OBS, 2 clients)" — cheap operational confidence that the output is actually being watched.

---

## 10. Renderer

Route: `/render/:channelId` (e.g. `http://<host>:9350/render/program`). Query params: `?transparent=1` (default), `?safe=1` (draw safe-area guides), `?scale=`.

The page is deliberately minimal:

```tsx
function RendererRoot({ channelId }) {
  const state = useChannelState(channelId);   // WS-backed store
  return (
    <div className="fixed inset-0 overflow-hidden bg-transparent">
      {sortedLayers(state).map(([layer, ls]) => (
        <LayerHost key={ls.runId} layer={layer} layerState={ls} channelId={channelId} />
      ))}
    </div>
  );
}
```

`LayerHost` resolves `templateId` against the client registry, provides the lifecycle/meta/feed contexts, wraps the template in an error boundary (a throwing template blacks out its own layer and reports upstream, never the page), and keys on `runId` so replace-on-layer unmounts cleanly.

OBS setup (documented in-app on a `/render` index page that lists channels with copy-URL buttons): browser source at canvas resolution, custom CSS blank, "Shutdown source when not visible" **off**, "Refresh browser when scene becomes active" **off** — reconnect logic makes refreshes survivable, but not refreshing is still better. Background is transparent by default; OBS composites it.

Renderer pixel dimensions are whatever the browser source says; templates position with absolute/viewport units against a design resolution. A `--hydra-scale` root variable derived from `min(vw/1920, vh/1080)` is available for templates that want resolution-independent sizing, following the scorebug work's pixel-accuracy conventions.

---

## 11. Data Bus (expansion seam, partially built in v1)

The requirement: outside apps publish data that graphics pick up. The v1 build is small but real, and the seam is the part that must be right now.

**Model.** A *feed* is `{ feedId, data: JSON, rev, updatedAt, schema? }`. Server-held, latest-value-wins, retained (new subscribers immediately get the current value). Optional registered schema → server rejects malformed publishes with a 422 naming the path that failed.

**Producers** (any of):
- `POST /api/data/:feedId` — plain JSON body, from the OpenAPI surface. This is the one external tools will actually use; curl-able from anything.
- WS `hello{role:"external"}` + a `publishFeed` client message (added to the union when needed) for high-frequency producers (a scraper pushing a scoreboard 5×/sec shouldn't pay HTTP per update).

**Consumers.** Templates call `useDataFeed("scoreboard", ScoreboardSchema)`; the renderer subscribes to `feed:scoreboard` lazily on first use, the hook validates and returns typed data or `undefined` while absent. Feed data and template props are deliberately orthogonal: props are operator intent ("show the scoreboard, home team on left"), feeds are world state ("score is 4–2"). A template freely combines both.

**Reserved, designed-for, not built in v1:**
- *Prop bindings*: a rundown item prop whose value is a feed path expression (`{"$feed": "scoreboard", "path": "home.score"}`), resolved server-side with re-broadcast on feed change — makes generated forms data-drivable without template code. The `props` wire type is already `unknown`-shaped, so this slots in as a server-side resolution pass plus a form widget.
- *Feed catalog UI*: control-panel page listing feeds, last value, last publisher, staleness.
- *Pull adapters*: server-side pollers (HTTP scrape → feed) configured in the DB, for sources that can't push. This is where a Statcast/StatCrew ingest would live.

---

## 12. Persistence

SQLite file in the app data dir (`hydra.db`), WAL mode. Kysely over `bun:sqlite`. Migrations are numbered SQL files run at server boot inside a transaction, tracked in a `migrations` table.

```sql
CREATE TABLE folders   (id TEXT PRIMARY KEY, parent_id TEXT REFERENCES folders(id),
                        name TEXT NOT NULL, sort REAL NOT NULL);
CREATE TABLE rundowns  (id TEXT PRIMARY KEY, folder_id TEXT REFERENCES folders(id),
                        name TEXT NOT NULL, sort REAL NOT NULL,
                        created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE rundown_items (id TEXT PRIMARY KEY,
                        rundown_id TEXT NOT NULL REFERENCES rundowns(id) ON DELETE CASCADE,
                        template_id TEXT NOT NULL, name TEXT NOT NULL,
                        props TEXT NOT NULL,          -- JSON, validated before write
                        layer_override INTEGER, sort REAL NOT NULL);
CREATE TABLE channels  (id TEXT PRIMARY KEY, name TEXT NOT NULL, persistent INTEGER NOT NULL);
CREATE TABLE channel_snapshots (channel_id TEXT PRIMARY KEY REFERENCES channels(id),
                        state TEXT NOT NULL, updated_at INTEGER NOT NULL);
CREATE TABLE data_feeds (id TEXT PRIMARY KEY, schema TEXT, retained TEXT,
                        rev INTEGER NOT NULL DEFAULT 0, updated_at INTEGER);
CREATE TABLE settings  (key TEXT PRIMARY KEY, value TEXT NOT NULL);
```

`sort REAL` + fractional indexing for drag-reorder without renumbering. JSON columns are always `JSON.parse` → `schema.parse` on read; the DB is storage, the protocol package is truth.

---

## 13. Control Panel

Layout, three regions:

```
┌──────────────┬──────────────────────────────┬─────────────────────┐
│ Library      │ Rundown                      │ Inspector           │
│              │                              │                     │
│ folder tree  │ ordered item list            │ [Preview pane]      │
│  ▸ MLB       │  ● L3: Harper — 1B    [AIR]  │  (iframe renderer,  │
│  ▾ Wrestling │  ○ Bug: Top Right            │   preview channel)  │
│    Rundown A │  ○ Ticker: Headlines         │                     │
│    Rundown B │                              │ [Control form]      │
│ ─────────────│  toolbar: + add from         │  auto-generated or  │
│ Templates    │  template, reorder, dup      │  custom control     │
│  palette     │                              │                     │
│              │                              │ [PREVIEW][TAKE]     │
│              │                              │ [UPDATE] [STOP]     │
├──────────────┴──────────────────────────────┴─────────────────────┤
│ Status: server ✓ · program renderer ✓ (2) · feeds: scoreboard 3s  │
└───────────────────────────────────────────────────────────────────┘
```

Operator flow: select an item → inspector shows its form and a preview pane already showing the graphic on an ephemeral preview channel → edit props (preview updates live via the same `playout.update` path, pointed at the preview channel) → **TAKE** plays it to program with the current props → further edits enable **UPDATE** (or auto-push if "live edit" toggle is on) → **STOP** animates it out.

On-air indicators are derived, not stored: the panel subscribes to `channel:program` like any client and matches `itemId` provenance on layer states to badge rundown rows. This means a second control panel instance shows correct on-air state for free.

Keyboard: number keys select rundown rows, `Enter` = take, `Backspace` = stop selected, `Esc` = clear channel (confirm). Global hotkeys and Companion/Stream Deck mappings ride on the OpenAPI surface later rather than a bespoke protocol.

Ad-hoc plays (template palette → play without saving an item) are supported and marked as such in the on-air list; "save as item" promotes one into the current rundown.

---

## 14. Tauri Packaging

Tauri v2. The Rust side stays under ~200 lines:

- **Sidecar:** `bun build --compile` produces per-target `hydra-server-<triple>` binaries; `tauri.conf.json > bundle.externalBin` ships them. On setup, Tauri spawns the sidecar with `--port` and `--data-dir` (resolved app data path), waits on `GET /api/system/health` (5 s timeout → error window), then creates the main window at `http://127.0.0.1:<port>/`.
- **Lifecycle:** single-instance plugin (second launch focuses the window); on exit, SIGTERM to the sidecar, which closes WS connections, flushes snapshots, checkpoints WAL. Tray icon with "Open panel / Copy renderer URL / Quit".
- **Networking:** the sidecar binds `0.0.0.0` by default (setting: localhost-only mode) precisely so OBS on another machine can reach `/render/program`. First-run UX surfaces the LAN URL (enumerate non-loopback interfaces) with a copy button, because "what do I paste into OBS" is the whole ballgame. Windows Firewall will prompt on first bind; the installer docs note it. Port defaults to **9350**, configurable in settings, sidecar restarts on change.
- **Not** proxying through Tauri's own protocol: the webview loads from the HTTP server like every other client. One origin, one code path, no CORS anywhere (same-origin for the panel; the renderer and API set permissive CORS headers since OBS and external producers are cross-origin by nature).
- **Headless mode:** `hydra-server` is a complete product without Tauri — `./hydra-server --port 9350 --data-dir ./data` on a Linode box or the venue's machine-room PC, panel opened in any browser. CI builds it as a standalone artifact alongside the desktop bundles.

Dev loop: `bun dev` runs the server with Vite dev servers for control/renderer proxied behind it (server serves built assets in prod, proxies in dev), `bun tauri dev` wraps that when the shell itself is being worked on. Template authoring never requires Tauri.

---

## 15. Typechecking Strategy (end to end)

The claim "everything is typechecked" cashes out as:

1. **One schema source.** Every wire shape, DB payload column, and template prop type originates as a Zod schema in `protocol` or a template manifest. TypeScript types are always `z.infer`; no hand-written duplicates.
2. **RPC:** oRPC contract in `protocol`; server implements it (compile error on drift), clients consume generated typed procedures. Inputs/outputs runtime-validated at the boundary.
3. **WS:** `TypedSocket<ClientMessage, ServerMessage>` wrapper; both directions `safeParse`d, unknown messages logged and dropped. The discriminated unions make exhaustive `switch` handling compiler-enforced (`satisfies never` default arms).
4. **Templates:** `PropsOf<manifest>` for components and controls; `previews` and `defaults` checked against the schema at compile time; runtime validation on item save and on play.
5. **DB:** Kysely's typed schema interface, generated types kept adjacent to migrations; JSON columns re-validated on read.
6. **Cross-package:** TS project references, `bun run typecheck` in CI over the whole graph, ESLint boundary rules for the manifest/component split and the no-React-in-server rule.

Runtime validation happens at every trust boundary (HTTP in, WS in, DB out) and nowhere else — internal calls trust the types.

---

## 16. Failure Modes, Considered

| Failure | Behavior |
|---|---|
| OBS refreshes the browser source | Renderer reconnects, resubscribes, receives snapshot, remounts on-air graphics in `on` phase. No intro replay (phase comes from server state). |
| Server crashes mid-show | Tauri (or systemd, headless) restarts it; program snapshot restores from SQLite; renderers reconnect and re-render. Sub-5 s outage target. |
| Template throws at render | Layer-scoped error boundary; that layer goes empty, error surfaces as a control-panel toast with template id + stack. Other layers unaffected. |
| Renderer never sends `outComplete` | `outTimeoutMs` fires server-side; layer force-removed; state stays consistent for all clients. |
| Operator plays onto an occupied layer | Replace semantics: old run is hard-removed (no out animation — broadcast convention is that a take cuts), new run mounts with `in`. A settings flag can switch to out-then-in later if wanted. |
| Stale control panel (laptop slept) | Reconnect + snapshot; `rev` comparison discards anything stale; TanStack Query refetches library data on focus. |
| Two operators edit the same item | Last write wins in v1, `updatedAt` shown in the inspector. Documented limitation. |

---

## 17. Future Work (explicitly out, seams reserved)

- **Prop↔feed bindings** and pull adapters (§11) — the nearest-term expansion, and the reason `data.*` routes exist on day one.
- **Companion / Stream Deck**: generic HTTP against the OpenAPI spec covers v1; a native Companion module is a nice-to-have.
- **Dynamic template bundles**: migrate `templates` from compiled-in to runtime-loaded ESM bundles (each template already has the manifest/component split a loader needs; the registry becomes async). Enables shipping graphics packages without rebuilding the app.
- **Rundown automation**: timed auto-advance, macros (one button → N commands), a `sequence` command type in the playout engine.
- **Multi-operator**: presence, soft locks on items, command attribution in a playout log.
- **Playout log**: append-only event table (who played what when) — cheap to add, valuable for post-show review.
- **Auth**: token on the API/WS for non-LAN deployments.
- **Recording-friendly renderer**: deterministic clock injection so graphics can be re-rendered frame-accurately for post.

---

## 18. Build Order

1. `protocol` + `template-kit` skeletons; one hello-world template; server with WS hub + in-memory playout; bare renderer. *Milestone: play/stop a graphic into OBS from `curl`.*
2. oRPC contract + control panel shell: template palette, ad-hoc play, auto-form v1 (strings/numbers/booleans/enums), live update path. *Milestone: type in a box, watch OBS change.*
3. SQLite + library: folders, rundowns, items, reorder, on-air badges, preview channels + inspector preview pane.
4. Lifecycle polish (out animations, timeouts, snapshot restore), custom control support, remaining auto-form widgets.
5. Data bus v1 (`POST /api/data/:feedId`, `useDataFeed`), OpenAPI spec published at `/api/openapi.json`.
6. Tauri shell, sidecar compilation, installers, first-run LAN URL UX.

Each milestone is demoable against real OBS, which is the only acceptance test that matters.
