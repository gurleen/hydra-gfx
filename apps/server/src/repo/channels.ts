import type { ChannelMeta, ChannelState } from "@hydra/protocol";
import type { Kysely } from "kysely";
import type { Database } from "../db/types";

export class ChannelsRepo {
  constructor(private readonly db: Kysely<Database>) {}

  async list(): Promise<ChannelMeta[]> {
    const rows = await this.db.selectFrom("channels").selectAll().execute();
    return rows.map((r) => ({ id: r.id as ChannelMeta["id"], name: r.name, persistent: !!r.persistent }));
  }

  async ensure(id: string, name: string, persistent: boolean): Promise<ChannelMeta> {
    const existing = await this.db.selectFrom("channels").selectAll().where("id", "=", id).executeTakeFirst();
    if (existing) return { id: existing.id as ChannelMeta["id"], name: existing.name, persistent: !!existing.persistent };
    await this.db.insertInto("channels").values({ id, name, persistent: persistent ? 1 : 0 }).execute();
    return { id: id as ChannelMeta["id"], name, persistent };
  }

  async saveSnapshot(channelId: string, state: ChannelState): Promise<void> {
    const now = Date.now();
    await this.db
      .insertInto("channel_snapshots")
      .values({ channel_id: channelId, state: JSON.stringify(state), updated_at: now })
      .onConflict((oc) => oc.column("channel_id").doUpdateSet({ state: JSON.stringify(state), updated_at: now }))
      .execute();
  }

  async loadSnapshot(channelId: string): Promise<ChannelState | undefined> {
    const row = await this.db.selectFrom("channel_snapshots").selectAll().where("channel_id", "=", channelId).executeTakeFirst();
    return row ? (JSON.parse(row.state) as ChannelState) : undefined;
  }
}
