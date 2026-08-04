import type { Kysely } from "kysely";
import type { Database } from "../db/types";

export interface StoredFeed {
  id: string;
  schema: unknown | null;
  data: unknown;
  rev: number;
  updatedAt: number | null;
}

export class FeedsRepo {
  constructor(private readonly db: Kysely<Database>) {}

  async list(): Promise<StoredFeed[]> {
    const rows = await this.db.selectFrom("data_feeds").selectAll().execute();
    return rows.map((r) => ({
      id: r.id,
      schema: r.schema ? JSON.parse(r.schema) : null,
      data: r.retained ? JSON.parse(r.retained) : undefined,
      rev: r.rev,
      updatedAt: r.updated_at,
    }));
  }

  async get(id: string): Promise<StoredFeed | undefined> {
    const row = await this.db.selectFrom("data_feeds").selectAll().where("id", "=", id).executeTakeFirst();
    if (!row) return undefined;
    return {
      id: row.id,
      schema: row.schema ? JSON.parse(row.schema) : null,
      data: row.retained ? JSON.parse(row.retained) : undefined,
      rev: row.rev,
      updatedAt: row.updated_at,
    };
  }

  async upsert(id: string, data: unknown, rev: number): Promise<void> {
    const now = Date.now();
    await this.db
      .insertInto("data_feeds")
      .values({ id, retained: JSON.stringify(data), rev, updated_at: now, schema: null })
      .onConflict((oc) => oc.column("id").doUpdateSet({ retained: JSON.stringify(data), rev, updated_at: now }))
      .execute();
  }
}
