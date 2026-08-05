# HYDRA design tokens

Control-room visual language for Hydra/GFX's operator surfaces (`apps/control`
and the primitives in `packages/ui`). Vibe: tactile hardware — beveled,
machined controls with recessed LED-style readouts, dense (9/10), dark-only.

Not used by `apps/renderer`'s broadcast-output canvas — that's a separate
visual domain driven by each template's own design (see `packages/templates`).

## Rules that matter

- **Tally is law.** `--tally-pgm` (red) means on-air/program, `--tally-pvw`
  (green) means preview/next. Never used decoratively — a destructive-but-
  offline action (Stop, Remove) is **not** red; only actions that put
  something on air are.
- **Mono-first, uppercase, tracked.** `--font-mono` (IBM Plex Mono) for
  everything; labels are uppercase with `--label-tracking`. Numerics use
  tabular figures (`--numeric-features`).
- **4px grid, square corners.** `--radius-1` (2px) is the max rounding —
  nothing pill-shaped.
- **Motion is near-instant.** 60–120ms max (`--t-fast` / `--t-med`); tally
  and bus-state changes are 0ms, no transition at all.

## Files

`fonts.css` → `colors.css` → `typography.css` → `spacing.css` → `effects.css`
→ `base.css`, imported in that order by `index.css`.
