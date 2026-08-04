import { manifests } from "@hydra/templates/registry.manifests";
import type { Manifest } from "@hydra/template-kit/manifest";
import { toTemplateMeta } from "@hydra/template-kit/manifest";
import type { TemplateId, TemplateMeta } from "@hydra/protocol";

const byId = new Map<string, Manifest>(manifests.map((m) => [m.id, m as Manifest]));

export function getManifest(templateId: string): Manifest | undefined {
  return byId.get(templateId);
}

export function requireManifest(templateId: string): Manifest {
  const manifest = getManifest(templateId);
  if (!manifest) throw new Error(`Unknown template "${templateId}"`);
  return manifest;
}

export function listTemplateMeta(): TemplateMeta[] {
  return manifests.map((m) => toTemplateMeta(m as Manifest));
}

/** Validates and normalizes props for a template, filling defaults. Throws on unrecoverable schema mismatch. */
export function parseProps(templateId: TemplateId | string, props: unknown): Record<string, unknown> {
  const manifest = requireManifest(templateId);
  return manifest.schema.parse(props) as Record<string, unknown>;
}
