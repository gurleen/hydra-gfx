import type { TemplateId } from "@hydra/protocol/domain/ids";
import type { TemplateMeta } from "@hydra/protocol/domain/templates";
import { z } from "zod";

export interface ManifestInput<Schema extends z.ZodObject> {
  id: string;
  name: string;
  description: string;
  schema: Schema;
  defaultLayer: number;
  /** Server force-removes the run if the renderer doesn't signal `outComplete` within this window. */
  outTimeoutMs: number;
  /** If set, the renderer flips phase in→on after this many ms without waiting on the template. */
  inDurationMs?: number;
  previews: Array<{ name: string; props: z.input<Schema> }>;
  /** Declarative only — whether index.ts binds a `control` component. The manifest never imports it (§6.1). */
  hasCustomControl?: boolean;
}

export interface Manifest<Schema extends z.ZodObject = z.ZodObject> {
  id: TemplateId;
  name: string;
  description: string;
  schema: Schema;
  defaultLayer: number;
  outTimeoutMs: number;
  inDurationMs: number | null;
  previews: Array<{ name: string; props: z.input<Schema> }>;
  hasCustomControl: boolean;
}

/**
 * Registers a template's schema/metadata. Server-safe: no React here — see
 * design doc §6.1 for why the manifest/component split is load-bearing.
 *
 * Every schema field must tolerate a missing value (`.default()` or
 * `.optional()`), so that props saved under an older version of the schema
 * still parse after the template evolves (design doc §6.5 — schema drift).
 * Enforced here at registration time by probing `schema.safeParse({})`.
 */
export function defineManifest<Schema extends z.ZodObject>(input: ManifestInput<Schema>): Manifest<Schema> {
  const probe = input.schema.safeParse({});
  if (!probe.success) {
    const badPaths = [...new Set(probe.error.issues.map((issue) => issue.path.join(".") || "(root)"))];
    throw new Error(
      `Template "${input.id}": every schema field must have .default() or be .optional() so old ` +
        `rundown items parse cleanly after the schema changes. Missing defaults on: ${badPaths.join(", ")}`,
    );
  }

  return {
    id: input.id as TemplateId,
    name: input.name,
    description: input.description,
    schema: input.schema,
    defaultLayer: input.defaultLayer,
    outTimeoutMs: input.outTimeoutMs,
    inDurationMs: input.inDurationMs ?? null,
    previews: input.previews,
    hasCustomControl: input.hasCustomControl ?? false,
  };
}

/** `z.output<manifest["schema"]>` — a template author never writes a prop type by hand. */
export type PropsOf<M extends { schema: z.ZodObject }> = z.output<M["schema"]>;

export function toTemplateMeta(manifest: Manifest): TemplateMeta {
  return {
    id: manifest.id,
    name: manifest.name,
    description: manifest.description,
    defaultLayer: manifest.defaultLayer,
    outTimeoutMs: manifest.outTimeoutMs,
    inDurationMs: manifest.inDurationMs,
    propsSchema: z.toJSONSchema(manifest.schema, { io: "input" }),
    previews: manifest.previews.map((p) => ({ name: p.name, props: p.props as Record<string, unknown> })),
    hasCustomControl: manifest.hasCustomControl,
  };
}
