import { z } from "zod";
import { ChannelId, ItemId, RunId, TemplateId } from "./ids";

export const Phase = z.enum(["in", "on", "out"]);
export type Phase = z.output<typeof Phase>;

export const LayerState = z.object({
  runId: RunId,
  templateId: TemplateId,
  props: z.record(z.string(), z.unknown()),
  phase: Phase,
  itemId: ItemId.nullable(), // provenance; null for ad-hoc plays
  startedAt: z.number(),
});
export type LayerState = z.output<typeof LayerState>;

export const ChannelState = z.object({
  channelId: ChannelId,
  layers: z.record(z.string(), LayerState), // key: layer number as string
  rev: z.number().int(), // monotonic revision, bumps on every mutation
});
export type ChannelState = z.output<typeof ChannelState>;

export const PlayCmd = z.object({
  channelId: ChannelId,
  templateId: TemplateId,
  props: z.record(z.string(), z.unknown()),
  layer: z.number().int().optional(), // falls back to template's defaultLayer
  itemId: ItemId.nullable().default(null),
});
export type PlayCmd = z.output<typeof PlayCmd>;

export const UpdateCmd = z.object({
  channelId: ChannelId,
  layer: z.number().int(),
  props: z.record(z.string(), z.unknown()),
  mode: z.enum(["merge", "replace"]).default("merge"),
});
export type UpdateCmd = z.output<typeof UpdateCmd>;

export const StopCmd = z.object({
  channelId: ChannelId,
  layer: z.number().int(),
});
export type StopCmd = z.output<typeof StopCmd>;

export const ClearCmd = z.object({
  channelId: ChannelId,
  hard: z.boolean().default(false),
});
export type ClearCmd = z.output<typeof ClearCmd>;

export const ChannelMeta = z.object({
  id: ChannelId,
  name: z.string(),
  persistent: z.boolean(),
});
export type ChannelMeta = z.output<typeof ChannelMeta>;

export const EnsureChannelInput = z.object({
  id: ChannelId,
  name: z.string().optional(),
});
