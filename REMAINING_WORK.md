# Remaining work

What's left against the original design document, as of the current state
of `main`. Section references (`§N`) point back to the design doc.

The core loop is real and working end to end — author a template, play it
from the control panel or from `curl`, watch it render live, take/update/
stop it. Everything below is what's missing or partial against the full v1
spec, not blockers to that loop.

## Gaps within v1 scope

Things the design doc calls for in v1 that are missing or incomplete —
these are the actual to-do list, roughly in the order they'd bite an
operator.

- **No rename/move/delete/duplicate UI for folders and rundowns.** The
  RPCs exist and work (`library.folders.{rename,move,remove}`,
  `library.rundowns.{rename,move,remove,duplicate}`) but `LibraryPanel`
  only wires up create — there's no way to rename a folder or delete a
  rundown from the control panel itself. Item-level CRUD (the actual rundown
  contents) has full UI; the folder/rundown rename/delete layer doesn't.
  (Dragging projects between folders, reordering them, and nesting folders
  via drag is now wired — that's the missing *organizational-move* half; the
  rename/delete/duplicate buttons are still absent.)
- **Reorder renumbers instead of using fractional indexing.** §12 calls
  for `sort REAL` + fractional/midpoint indexing specifically so
  drag-reorder doesn't renumber the whole list. `reorderItems` currently
  just reassigns `1..N` sequentially on every reorder — functionally fine
  today, but loses the point of a `REAL` sort column, and would need
  revisiting if reordering becomes concurrent or drag-and-drop.
- **Drag-and-drop in the library tree.** Projects (rundowns) can be dragged
  to reorder, moved into folders, and folders nested, all persisting via the
  `library.{rundowns,folders}.reorder` RPCs. Item-level ↑/↓ buttons remain
  for within-rundown reordering.
- **Keyboard shortcuts are partial.** §13 specifies number keys select,
  `Enter` = take, `Backspace` = stop, `Esc` = clear channel (with
  confirm). Only number-key-select and `Backspace` = stop are wired.
  `Enter` = take and `Esc` = clear-channel are not — the latter would
  reuse the `Dialog` confirmation pattern already built for Take.
- **Schema-drift "needs migration" UI isn't built.** §6.5's policy of
  every field having `.default()` is enforced (at manifest registration,
  via `defineManifest`), so *missing* keys always parse fine. But the
  specific UI behavior the doc asks for — a visible "needs migration"
  badge on an item whose stored props fail `safeParse` even after
  defaults (e.g. a field that changed type), with a salvage-and-resave
  flow — doesn't exist. Today that item would just fail to parse on
  play/update with a raw error, not a graceful in-UI recovery path.
- **No per-item layer-override UI.** `RundownItem.layerOverride` exists
  in the schema and DB and is respected by the playout engine, but
  `InspectorPanel` always creates items with `layerOverride: null`.
  There's no control to actually set one.
- **No control-panel UI for channels beyond `program`.** `playout.channels.*`
  (list/ensure) works and the engine is genuinely multi-channel, but the
  only channels ever targeted from the UI are `program` and ephemeral
  preview channels. Named additional persistent channels (§2, "`program`
  is the default; other channels are user-defined") have no operator-facing
  way to create or target them.
- **No unified "on-air list."** §13's operator flow implies visibility
  into everything currently live, not just the row highlight for whatever
  rundown happens to be open. Right now, on-air state for saved items
  shows correctly via badges *within their own rundown*, and the
  Inspector shows on-air status for whatever's currently selected — but
  there's no single panel listing every currently-playing layer across
  the program channel regardless of what's selected. Ad-hoc plays in
  particular become invisible once you navigate away from them.
- **`image` auto-form widget isn't distinct from `text`.** §7's widget
  table lists `image` as its own string widget (implying some kind of
  picker/upload affordance); it currently falls through to a plain text
  input, same as the default case.
- **First-run LAN URL UX isn't in the control panel.** §14 wants this
  surfaced on first run so "what do I paste into OBS" is answered
  immediately. The pieces exist — `system.info` returns `lanUrls`, and
  the renderer's own `/render` index page has copy-URL buttons per
  channel — but there's no dedicated first-run screen or persistent
  "here's your LAN URL" affordance in the control panel itself, and the
  Tauri shell doesn't surface it beyond the console log at startup.
- **No settings UI.** Port and localhost-only-mode are real (CLI
  flags / env vars, respected by the server), but §14 wants them
  operator-configurable with the sidecar restarting on change. There's no
  settings screen to do that from.

## Packaging / ops

- **No CI.** No `.github/workflows` — nothing builds, typechecks, or lints
  on push. `bun run typecheck`, `eslint`, and the various `build` scripts
  all work locally; none of it runs automatically.
- **Tauri bundles were never produced.** The shell itself is real —
  `cargo check`/`clippy` pass, the sidecar spawns, health-checks, and
  opens a window — but an actual signed/notarized `tauri build` output
  (`.dmg`/`.msi`/`.deb`/`.AppImage`) has never been run, and doing so for
  real would need signing credentials this environment doesn't have.
- **No installer docs.** §14 mentions noting the Windows Firewall prompt
  for operators; there's no install/setup doc at all yet.

## Minor fidelity nitpicks

- The OpenAPI spec is served at `/api/spec.json`; §18 milestone 5 names it
  `/api/openapi.json`. Trivial rename, just flagging the mismatch.
- No automated tests exist yet. `template-kit/testing`'s `MockLifecycle`
  is built and exported for exactly this purpose but nothing uses it —
  there's no test suite in the repo at all (design doc doesn't mandate
  one, but the testing seam it asks for is currently unused).

## Explicitly out of scope (design doc §1.2 — not gaps)

Confirmed still correctly unbuilt, per the design doc's own v1 non-goals:

- Multi-operator concurrency control (locking, presence, conflict resolution)
- Dynamic (runtime-loaded) template bundles — templates compile into the app
- Timeline/sequence automation (auto-advance, timed takes)
- Auth — server is unauthenticated, LAN-only by assumption
- NDI/SDI output, in-app compositing, video playback management

## Reserved future work (§17 — seams left, not built)

Also confirmed correctly unbuilt; each has an explicit seam already in
place per the design doc's intent:

- **Prop↔feed bindings** — the nearest-term one. `data.*` routes and
  `useDataFeed` exist specifically so this slots in later as a
  server-side resolution pass + a form widget, per §11.
- **Feed catalog UI**, **pull adapters** (§11)
- **Companion / Stream Deck** — the OpenAPI surface (`/api/spec.json`)
  already covers generic-HTTP integration; a native module is a
  nice-to-have
- **Playout log** — append-only event table; noted in §17 as "cheap to
  add, valuable for post-show review"
- **Recording-friendly renderer** (deterministic clock injection)
