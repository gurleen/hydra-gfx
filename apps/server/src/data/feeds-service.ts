import type { DataFeed, FeedId, FeedSummary } from "@hydra/protocol";
import type { FeedsRepo } from "../repo/feeds";

interface FeedRecord {
  data: unknown;
  rev: number;
  updatedAt: number;
}

/**
 * Server-held, latest-value-wins data bus (design doc §11). Retained: new
 * subscribers immediately get the current value. Persisted so feeds survive
 * a restart (producers don't have to replay).
 */
export class FeedsService {
  private feeds = new Map<string, FeedRecord>();

  constructor(
    private readonly repo: FeedsRepo,
    private readonly publish: (feedId: FeedId, data: unknown, rev: number) => void,
  ) {}

  async bootstrap(): Promise<void> {
    for (const stored of await this.repo.list()) {
      this.feeds.set(stored.id, { data: stored.data, rev: stored.rev, updatedAt: stored.updatedAt ?? Date.now() });
    }
  }

  async publishFeed(feedId: string, data: unknown): Promise<DataFeed> {
    const current = this.feeds.get(feedId);
    const rev = (current?.rev ?? 0) + 1;
    const updatedAt = Date.now();
    this.feeds.set(feedId, { data, rev, updatedAt });
    await this.repo.upsert(feedId, data, rev);
    this.publish(feedId as FeedId, data, rev);
    return { feedId: feedId as FeedId, data, rev, updatedAt, schema: null };
  }

  get(feedId: string): DataFeed | undefined {
    const record = this.feeds.get(feedId);
    if (!record) return undefined;
    return { feedId: feedId as FeedId, data: record.data, rev: record.rev, updatedAt: record.updatedAt, schema: null };
  }

  list(): FeedSummary[] {
    return [...this.feeds.entries()].map(([feedId, record]) => ({
      feedId: feedId as FeedId,
      rev: record.rev,
      updatedAt: record.updatedAt,
      hasSchema: false,
    }));
  }
}
