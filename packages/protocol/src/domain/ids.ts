import { z } from "zod";

export const FolderId = z.string().brand("FolderId");
export const RundownId = z.string().brand("RundownId");
export const ItemId = z.string().brand("ItemId");
export const TemplateId = z.string().brand("TemplateId"); // stable string, e.g. "lower-third"
export const ChannelId = z.string().brand("ChannelId"); // "program" | "preview:<uuid>" | user-defined
export const RunId = z.string().brand("RunId"); // uuid per take
export const FeedId = z.string().brand("FeedId");

export type FolderId = z.output<typeof FolderId>;
export type RundownId = z.output<typeof RundownId>;
export type ItemId = z.output<typeof ItemId>;
export type TemplateId = z.output<typeof TemplateId>;
export type ChannelId = z.output<typeof ChannelId>;
export type RunId = z.output<typeof RunId>;
export type FeedId = z.output<typeof FeedId>;

export const PROGRAM_CHANNEL_ID = "program" as ChannelId;

export function isPreviewChannel(id: string): boolean {
  return id.startsWith("preview:");
}
