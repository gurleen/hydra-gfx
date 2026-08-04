import { z } from "zod";
import { TemplateId } from "./ids";

export const TemplatePreview = z.object({
  name: z.string(),
  props: z.record(z.string(), z.unknown()),
});
export type TemplatePreview = z.output<typeof TemplatePreview>;

/**
 * Wire-safe description of a template, shipped by `templates.list`. `propsSchema`
 * is the JSON Schema rendering of the manifest's Zod schema so non-TS clients
 * (see design doc §11) can introspect templates without importing the registry.
 */
export const TemplateMeta = z.object({
  id: TemplateId,
  name: z.string(),
  description: z.string(),
  defaultLayer: z.number().int(),
  outTimeoutMs: z.number().int(),
  inDurationMs: z.number().int().nullable(),
  propsSchema: z.unknown(), // JSON Schema
  previews: z.array(TemplatePreview),
  hasCustomControl: z.boolean(),
});
export type TemplateMeta = z.output<typeof TemplateMeta>;
