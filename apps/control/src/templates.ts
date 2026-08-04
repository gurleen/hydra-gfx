import { templates } from "@hydra/templates";

export { templates };

export const templateById = new Map(templates.map((t) => [t.manifest.id as string, t]));

export function defaultPropsFor(templateId: string): Record<string, unknown> {
  const template = templateById.get(templateId);
  if (!template) return {};
  return template.manifest.schema.parse({}) as Record<string, unknown>;
}
