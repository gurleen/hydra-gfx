import type { ColumnType, Generated } from "kysely";

export interface FoldersTable {
  id: string;
  parent_id: string | null;
  name: string;
  sort: number;
}

export interface RundownsTable {
  id: string;
  folder_id: string | null;
  name: string;
  sort: number;
  created_at: number;
  updated_at: number;
}

export interface RundownItemsTable {
  id: string;
  rundown_id: string;
  template_id: string;
  name: string;
  props: string; // JSON, validated before write
  layer_override: number | null;
  sort: number;
}

export interface ChannelsTable {
  id: string;
  name: string;
  persistent: ColumnType<number, number | boolean, number | boolean>;
}

export interface ChannelSnapshotsTable {
  channel_id: string;
  state: string; // JSON ChannelState
  updated_at: number;
}

export interface DataFeedsTable {
  id: string;
  schema: string | null;
  retained: string | null; // JSON
  rev: Generated<number>;
  updated_at: number | null;
}

export interface SettingsTable {
  key: string;
  value: string;
}

export interface MigrationsTable {
  name: string;
  applied_at: number;
}

export interface Database {
  folders: FoldersTable;
  rundowns: RundownsTable;
  rundown_items: RundownItemsTable;
  channels: ChannelsTable;
  channel_snapshots: ChannelSnapshotsTable;
  data_feeds: DataFeedsTable;
  settings: SettingsTable;
  migrations: MigrationsTable;
}
