/**
 * Numbered migrations, run in order inside a transaction at boot, tracked in
 * `migrations`. Kept as embedded strings (rather than loose .sql files) so
 * they survive `bun build --compile` into the sidecar binary — see design
 * doc §12 / §14. Each migration is a list of individual statements: bun:sqlite's
 * `.prepare()` (which Kysely's raw-sql execution goes through) only compiles
 * the first statement of a multi-statement string, so statements can't be
 * joined and split on `;`.
 */
export interface Migration {
  name: string;
  statements: string[];
}

export const migrations: Migration[] = [
  {
    name: "0001_init",
    statements: [
      `CREATE TABLE folders (
        id TEXT PRIMARY KEY,
        parent_id TEXT REFERENCES folders(id),
        name TEXT NOT NULL,
        sort REAL NOT NULL
      )`,
      `CREATE TABLE rundowns (
        id TEXT PRIMARY KEY,
        folder_id TEXT REFERENCES folders(id),
        name TEXT NOT NULL,
        sort REAL NOT NULL,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
      `CREATE TABLE rundown_items (
        id TEXT PRIMARY KEY,
        rundown_id TEXT NOT NULL REFERENCES rundowns(id) ON DELETE CASCADE,
        template_id TEXT NOT NULL,
        name TEXT NOT NULL,
        props TEXT NOT NULL,
        layer_override INTEGER,
        sort REAL NOT NULL
      )`,
      "CREATE INDEX idx_rundown_items_rundown_id ON rundown_items(rundown_id)",
      `CREATE TABLE channels (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        persistent INTEGER NOT NULL
      )`,
      `CREATE TABLE channel_snapshots (
        channel_id TEXT PRIMARY KEY REFERENCES channels(id),
        state TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
      `CREATE TABLE data_feeds (
        id TEXT PRIMARY KEY,
        schema TEXT,
        retained TEXT,
        rev INTEGER NOT NULL DEFAULT 0,
        updated_at INTEGER
      )`,
      `CREATE TABLE settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      )`,
    ],
  },
];
