import { z } from "zod";
import { FeedId } from "./ids";

export const DataFeed = z.object({
  feedId: FeedId,
  data: z.unknown(),
  rev: z.number().int(),
  updatedAt: z.number(),
  schema: z.unknown().nullable(), // JSON Schema, if the feed is registered with one
});
export type DataFeed = z.output<typeof DataFeed>;

export const PublishFeedInput = z.object({
  data: z.unknown(),
});

export const FeedSummary = z.object({
  feedId: FeedId,
  rev: z.number().int(),
  updatedAt: z.number(),
  hasSchema: z.boolean(),
});
export type FeedSummary = z.output<typeof FeedSummary>;
