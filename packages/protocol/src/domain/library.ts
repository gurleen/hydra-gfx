import { z } from "zod";
import { FolderId, ItemId, RundownId, TemplateId } from "./ids";

export const Folder = z.object({
  id: FolderId,
  parentId: FolderId.nullable(), // null = root
  name: z.string().min(1),
  sort: z.number(),
});
export type Folder = z.output<typeof Folder>;

export const Rundown = z.object({
  id: RundownId,
  folderId: FolderId.nullable(),
  name: z.string().min(1),
  sort: z.number(),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type Rundown = z.output<typeof Rundown>;

export const RundownItem = z.object({
  id: ItemId,
  rundownId: RundownId,
  templateId: TemplateId,
  name: z.string().min(1), // operator-facing label, e.g. "L3: Harper — 1B"
  props: z.record(z.string(), z.unknown()), // validated against the template's schema at the edges
  layerOverride: z.number().int().nullable(), // null = template's default layer
  sort: z.number(),
});
export type RundownItem = z.output<typeof RundownItem>;

export const CreateFolderInput = z.object({
  parentId: FolderId.nullable(),
  name: z.string().min(1),
});

export const CreateRundownInput = z.object({
  folderId: FolderId.nullable(),
  name: z.string().min(1),
});

export const CreateRundownItemInput = z.object({
  rundownId: RundownId,
  templateId: TemplateId,
  name: z.string().min(1),
  props: z.record(z.string(), z.unknown()),
  layerOverride: z.number().int().nullable().default(null),
});

export const UpdateRundownItemInput = z.object({
  id: ItemId,
  name: z.string().min(1).optional(),
  props: z.record(z.string(), z.unknown()).optional(),
  layerOverride: z.number().int().nullable().optional(),
});
