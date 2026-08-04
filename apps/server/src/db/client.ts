import { Database as BunDatabase } from "bun:sqlite";
import { Kysely, sql } from "kysely";
import { BunSqliteDialect } from "kysely-bun-sqlite";
import { migrations } from "./migrations";
import type { Database } from "./types";

export function createDb(dbPath: string): Kysely<Database> {
  const sqlite = new BunDatabase(dbPath);
  sqlite.exec("PRAGMA journal_mode = WAL;");
  sqlite.exec("PRAGMA foreign_keys = ON;");

  const db = new Kysely<Database>({
    dialect: new BunSqliteDialect({ database: sqlite }),
  });

  return db;
}

export async function runMigrations(db: Kysely<Database>): Promise<void> {
  await db.schema
    .createTable("migrations")
    .ifNotExists()
    .addColumn("name", "text", (c) => c.primaryKey())
    .addColumn("applied_at", "integer", (c) => c.notNull())
    .execute();

  const applied = new Set((await db.selectFrom("migrations").select("name").execute()).map((r) => r.name));

  for (const migration of migrations) {
    if (applied.has(migration.name)) continue;
    await db.transaction().execute(async (trx) => {
      for (const statement of migration.statements) {
        await sql.raw(statement).execute(trx);
      }
      await trx.insertInto("migrations").values({ name: migration.name, applied_at: Date.now() }).execute();
    });
    console.log(`[db] applied migration ${migration.name}`);
  }
}
