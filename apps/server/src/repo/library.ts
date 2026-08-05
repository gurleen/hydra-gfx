import type { Folder, Rundown, RundownItem } from "@hydra/protocol";
import type { Kysely } from "kysely";
import { nanoid } from "nanoid";
import type { Database } from "../db/types";

function rowToFolder(row: { id: string; parent_id: string | null; name: string; sort: number }): Folder {
  return { id: row.id as Folder["id"], parentId: row.parent_id as Folder["parentId"], name: row.name, sort: row.sort };
}

function rowToRundown(row: {
  id: string;
  folder_id: string | null;
  name: string;
  sort: number;
  created_at: number;
  updated_at: number;
}): Rundown {
  return {
    id: row.id as Rundown["id"],
    folderId: row.folder_id as Rundown["folderId"],
    name: row.name,
    sort: row.sort,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToItem(row: {
  id: string;
  rundown_id: string;
  template_id: string;
  name: string;
  props: string;
  layer_override: number | null;
  sort: number;
}): RundownItem {
  return {
    id: row.id as RundownItem["id"],
    rundownId: row.rundown_id as RundownItem["rundownId"],
    templateId: row.template_id as RundownItem["templateId"],
    name: row.name,
    props: JSON.parse(row.props),
    layerOverride: row.layer_override,
    sort: row.sort,
  };
}

async function nextSort(db: Kysely<Database>, table: "folders" | "rundowns" | "rundown_items", scopeCol: string, scopeVal: string | null): Promise<number> {
  let query = db.selectFrom(table).select((eb) => eb.fn.max("sort").as("maxSort"));
  // Kysely's column typing is per-table; this helper spans three tables with a
  // runtime-chosen column name, so it steps outside the typed query builder here.
  /* eslint-disable @typescript-eslint/no-explicit-any */
  query = scopeVal === null ? (query as any).where(scopeCol, "is", null) : (query as any).where(scopeCol, "=", scopeVal);
  /* eslint-enable @typescript-eslint/no-explicit-any */
  const row = await query.executeTakeFirst();
  const max = (row as { maxSort: number | null } | undefined)?.maxSort;
  return (max ?? 0) + 1;
}

export class LibraryRepo {
  constructor(private readonly db: Kysely<Database>) {}

  // -- folders --------------------------------------------------------------

  async listFolders(): Promise<Folder[]> {
    const rows = await this.db.selectFrom("folders").selectAll().orderBy("sort").execute();
    return rows.map(rowToFolder);
  }

  async createFolder(input: { parentId: string | null; name: string }): Promise<Folder> {
    const id = nanoid();
    const sort = await nextSort(this.db, "folders", "parent_id", input.parentId);
    await this.db.insertInto("folders").values({ id, parent_id: input.parentId, name: input.name, sort }).execute();
    return { id: id as Folder["id"], parentId: input.parentId as Folder["parentId"], name: input.name, sort };
  }

  async renameFolder(id: string, name: string): Promise<Folder> {
    await this.db.updateTable("folders").set({ name }).where("id", "=", id).execute();
    const row = await this.db.selectFrom("folders").selectAll().where("id", "=", id).executeTakeFirstOrThrow();
    return rowToFolder(row);
  }

  async moveFolder(id: string, parentId: string | null, sort?: number): Promise<Folder> {
    const resolvedSort = sort ?? (await nextSort(this.db, "folders", "parent_id", parentId));
    await this.db.updateTable("folders").set({ parent_id: parentId, sort: resolvedSort }).where("id", "=", id).execute();
    const row = await this.db.selectFrom("folders").selectAll().where("id", "=", id).executeTakeFirstOrThrow();
    return rowToFolder(row);
  }

  /**
   * Removes a folder from any folder — including itself or one of its own
   * descendants — so a parent can never end up nested under its child.
   */
  private async isDescendantOf(
    db: Kysely<Database>,
    maybeDescendant: string | null,
    ancestorId: string,
  ): Promise<boolean> {
    const seen = new Set<string>();
    let cur = maybeDescendant;
    while (cur != null) {
      if (seen.has(cur)) throw new Error("folder tree contains a cycle");
      seen.add(cur);
      if (cur === ancestorId) return true;
      const row = await db.selectFrom("folders").select("parent_id").where("id", "=", cur).executeTakeFirst();
      cur = row?.parent_id ?? null;
    }
    return false;
  }

  async reorderFolders(parentId: string | null, orderedIds: string[]): Promise<Folder[]> {
    await this.db.transaction().execute(async (trx) => {
      // A folder may not end up nested under itself or a descendant of itself.
      if (parentId != null) {
        for (const id of orderedIds) {
          if (await this.isDescendantOf(trx, parentId, id)) {
            const row = await trx.selectFrom("folders").select("name").where("id", "=", id).executeTakeFirst();
            throw new Error(`cannot nest folder "${row?.name}" under one of its own folders`);
          }
        }
      }
      for (let i = 0; i < orderedIds.length; i++) {
        await trx
          .updateTable("folders")
          .set({ parent_id: parentId, sort: i + 1 })
          .where("id", "=", orderedIds[i] as string)
          .execute();
      }
    });
    let q = this.db.selectFrom("folders").selectAll().orderBy("sort");
    q = parentId === null ? q.where("parent_id", "is", null) : q.where("parent_id", "=", parentId);
    const rows = await q.execute();
    return rows.map(rowToFolder);
  }

  async removeFolder(id: string): Promise<void> {
    await this.db.deleteFrom("folders").where("id", "=", id).execute();
  }

  // -- rundowns ---------------------------------------------------------------

  async listRundowns(): Promise<Rundown[]> {
    const rows = await this.db.selectFrom("rundowns").selectAll().orderBy("sort").execute();
    return rows.map(rowToRundown);
  }

  async createRundown(input: { folderId: string | null; name: string }): Promise<Rundown> {
    const id = nanoid();
    const now = Date.now();
    const sort = await nextSort(this.db, "rundowns", "folder_id", input.folderId);
    await this.db
      .insertInto("rundowns")
      .values({ id, folder_id: input.folderId, name: input.name, sort, created_at: now, updated_at: now })
      .execute();
    return { id: id as Rundown["id"], folderId: input.folderId as Rundown["folderId"], name: input.name, sort, createdAt: now, updatedAt: now };
  }

  async renameRundown(id: string, name: string): Promise<Rundown> {
    await this.db.updateTable("rundowns").set({ name, updated_at: Date.now() }).where("id", "=", id).execute();
    const row = await this.db.selectFrom("rundowns").selectAll().where("id", "=", id).executeTakeFirstOrThrow();
    return rowToRundown(row);
  }

  async moveRundown(id: string, folderId: string | null, sort?: number): Promise<Rundown> {
    const resolvedSort = sort ?? (await nextSort(this.db, "rundowns", "folder_id", folderId));
    await this.db
      .updateTable("rundowns")
      .set({ folder_id: folderId, sort: resolvedSort, updated_at: Date.now() })
      .where("id", "=", id)
      .execute();
    const row = await this.db.selectFrom("rundowns").selectAll().where("id", "=", id).executeTakeFirstOrThrow();
    return rowToRundown(row);
  }

  async reorderRundowns(folderId: string | null, orderedIds: string[]): Promise<Rundown[]> {
    await this.db.transaction().execute(async (trx) => {
      for (let i = 0; i < orderedIds.length; i++) {
        await trx
          .updateTable("rundowns")
          .set({ folder_id: folderId, sort: i + 1, updated_at: Date.now() })
          .where("id", "=", orderedIds[i] as string)
          .execute();
      }
    });
    let q = this.db.selectFrom("rundowns").selectAll().orderBy("sort");
    q = folderId === null ? q.where("folder_id", "is", null) : q.where("folder_id", "=", folderId);
    const rows = await q.execute();
    return rows.map(rowToRundown);
  }

  async removeRundown(id: string): Promise<void> {
    await this.db.deleteFrom("rundowns").where("id", "=", id).execute();
  }

  async duplicateRundown(id: string, name?: string): Promise<Rundown> {
    const source = await this.db.selectFrom("rundowns").selectAll().where("id", "=", id).executeTakeFirstOrThrow();
    const items = await this.db.selectFrom("rundown_items").selectAll().where("rundown_id", "=", id).orderBy("sort").execute();
    const newRundown = await this.createRundown({ folderId: source.folder_id, name: name ?? `${source.name} copy` });
    for (const item of items) {
      await this.createItem({
        rundownId: newRundown.id,
        templateId: item.template_id as RundownItem["templateId"],
        name: item.name,
        props: JSON.parse(item.props),
        layerOverride: item.layer_override,
      });
    }
    return newRundown;
  }

  // -- items ------------------------------------------------------------------

  async listItemsByRundown(rundownId: string): Promise<RundownItem[]> {
    const rows = await this.db.selectFrom("rundown_items").selectAll().where("rundown_id", "=", rundownId).orderBy("sort").execute();
    return rows.map(rowToItem);
  }

  async createItem(input: {
    rundownId: string;
    templateId: string;
    name: string;
    props: Record<string, unknown>;
    layerOverride: number | null;
  }): Promise<RundownItem> {
    const id = nanoid();
    const sort = await nextSort(this.db, "rundown_items", "rundown_id", input.rundownId);
    await this.db
      .insertInto("rundown_items")
      .values({
        id,
        rundown_id: input.rundownId,
        template_id: input.templateId,
        name: input.name,
        props: JSON.stringify(input.props),
        layer_override: input.layerOverride,
        sort,
      })
      .execute();
    return {
      id: id as RundownItem["id"],
      rundownId: input.rundownId as RundownItem["rundownId"],
      templateId: input.templateId as RundownItem["templateId"],
      name: input.name,
      props: input.props,
      layerOverride: input.layerOverride,
      sort,
    };
  }

  async getItem(id: string): Promise<RundownItem | undefined> {
    const row = await this.db.selectFrom("rundown_items").selectAll().where("id", "=", id).executeTakeFirst();
    return row ? rowToItem(row) : undefined;
  }

  async updateItem(id: string, patch: { name?: string; props?: Record<string, unknown>; layerOverride?: number | null }): Promise<RundownItem> {
    const set: Record<string, unknown> = {};
    if (patch.name !== undefined) set.name = patch.name;
    if (patch.props !== undefined) set.props = JSON.stringify(patch.props);
    if (patch.layerOverride !== undefined) set.layer_override = patch.layerOverride;
    if (Object.keys(set).length > 0) {
      await this.db.updateTable("rundown_items").set(set).where("id", "=", id).execute();
    }
    const row = await this.db.selectFrom("rundown_items").selectAll().where("id", "=", id).executeTakeFirstOrThrow();
    return rowToItem(row);
  }

  async reorderItems(rundownId: string, orderedItemIds: string[]): Promise<RundownItem[]> {
    await this.db.transaction().execute(async (trx) => {
      for (let i = 0; i < orderedItemIds.length; i++) {
        await trx
          .updateTable("rundown_items")
          .set({ sort: i + 1 })
          .where("id", "=", orderedItemIds[i] as string)
          .where("rundown_id", "=", rundownId)
          .execute();
      }
    });
    return this.listItemsByRundown(rundownId);
  }

  async removeItem(id: string): Promise<void> {
    await this.db.deleteFrom("rundown_items").where("id", "=", id).execute();
  }

  async duplicateItem(id: string): Promise<RundownItem> {
    const source = await this.getItem(id);
    if (!source) throw new Error(`item ${id} not found`);
    return this.createItem({
      rundownId: source.rundownId,
      templateId: source.templateId,
      name: `${source.name} copy`,
      props: source.props,
      layerOverride: source.layerOverride,
    });
  }
}
