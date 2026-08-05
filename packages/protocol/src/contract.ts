import { oc } from "@orpc/contract";
import { z } from "zod";
import { FeedId, FolderId, ItemId, RundownId } from "./domain/ids";
import {
  CreateFolderInput,
  CreateRundownInput,
  CreateRundownItemInput,
  Folder,
  Rundown,
  RundownItem,
  UpdateRundownItemInput,
} from "./domain/library";
import { ChannelMeta, ChannelState, ClearCmd, EnsureChannelInput, PlayCmd, StopCmd, UpdateCmd } from "./domain/playout";
import { DataFeed, FeedSummary, PublishFeedInput } from "./domain/feeds";
import { TemplateMeta } from "./domain/templates";

// ---------------------------------------------------------------------------
// library.folders
// ---------------------------------------------------------------------------
const foldersList = oc.route({ method: "GET", path: "/library/folders" }).output(z.array(Folder));
const foldersCreate = oc.route({ method: "POST", path: "/library/folders" }).input(CreateFolderInput).output(Folder);
const foldersRename = oc
  .route({ method: "PATCH", path: "/library/folders/{id}" })
  .input(z.object({ id: FolderId, name: z.string().min(1) }))
  .output(Folder);
const foldersMove = oc
  .route({ method: "POST", path: "/library/folders/{id}/move" })
  .input(z.object({ id: FolderId, parentId: FolderId.nullable(), sort: z.number().optional() }))
  .output(Folder);
const foldersRemove = oc
  .route({ method: "DELETE", path: "/library/folders/{id}" })
  .input(z.object({ id: FolderId }))
  .output(z.object({ ok: z.boolean() }));
const foldersReorder = oc
  .route({ method: "POST", path: "/library/folders/reorder" })
  .input(z.object({ parentId: FolderId.nullable(), orderedIds: z.array(FolderId) }))
  .output(z.array(Folder));

// ---------------------------------------------------------------------------
// library.rundowns
// ---------------------------------------------------------------------------
const rundownsList = oc.route({ method: "GET", path: "/library/rundowns" }).output(z.array(Rundown));
const rundownsCreate = oc.route({ method: "POST", path: "/library/rundowns" }).input(CreateRundownInput).output(Rundown);
const rundownsRename = oc
  .route({ method: "PATCH", path: "/library/rundowns/{id}" })
  .input(z.object({ id: RundownId, name: z.string().min(1) }))
  .output(Rundown);
const rundownsMove = oc
  .route({ method: "POST", path: "/library/rundowns/{id}/move" })
  .input(z.object({ id: RundownId, folderId: FolderId.nullable(), sort: z.number().optional() }))
  .output(Rundown);
const rundownsRemove = oc
  .route({ method: "DELETE", path: "/library/rundowns/{id}" })
  .input(z.object({ id: RundownId }))
  .output(z.object({ ok: z.boolean() }));
const rundownsDuplicate = oc
  .route({ method: "POST", path: "/library/rundowns/{id}/duplicate" })
  .input(z.object({ id: RundownId, name: z.string().min(1).optional() }))
  .output(Rundown);
const rundownsReorder = oc
  .route({ method: "POST", path: "/library/rundowns/reorder" })
  .input(z.object({ folderId: FolderId.nullable(), orderedIds: z.array(RundownId) }))
  .output(z.array(Rundown));

// ---------------------------------------------------------------------------
// library.items
// ---------------------------------------------------------------------------
const itemsListByRundown = oc
  .route({ method: "GET", path: "/library/rundowns/{rundownId}/items" })
  .input(z.object({ rundownId: RundownId }))
  .output(z.array(RundownItem));
const itemsCreate = oc.route({ method: "POST", path: "/library/items" }).input(CreateRundownItemInput).output(RundownItem);
const itemsUpdate = oc.route({ method: "PATCH", path: "/library/items/{id}" }).input(UpdateRundownItemInput).output(RundownItem);
const itemsReorder = oc
  .route({ method: "POST", path: "/library/rundowns/{rundownId}/items/reorder" })
  .input(z.object({ rundownId: RundownId, orderedItemIds: z.array(ItemId) }))
  .output(z.array(RundownItem));
const itemsRemove = oc
  .route({ method: "DELETE", path: "/library/items/{id}" })
  .input(z.object({ id: ItemId }))
  .output(z.object({ ok: z.boolean() }));
const itemsDuplicate = oc
  .route({ method: "POST", path: "/library/items/{id}/duplicate" })
  .input(z.object({ id: ItemId }))
  .output(RundownItem);

// ---------------------------------------------------------------------------
// templates
// ---------------------------------------------------------------------------
const templatesList = oc.route({ method: "GET", path: "/templates" }).output(z.array(TemplateMeta));

// ---------------------------------------------------------------------------
// playout
// ---------------------------------------------------------------------------
const playoutPlay = oc.route({ method: "POST", path: "/playout/play" }).input(PlayCmd).output(ChannelState);
const playoutUpdate = oc.route({ method: "POST", path: "/playout/update" }).input(UpdateCmd).output(ChannelState);
const playoutStop = oc.route({ method: "POST", path: "/playout/stop" }).input(StopCmd).output(ChannelState);
const playoutClear = oc.route({ method: "POST", path: "/playout/clear" }).input(ClearCmd).output(ChannelState);
const channelsList = oc.route({ method: "GET", path: "/playout/channels" }).output(z.array(ChannelMeta));
const channelsEnsure = oc.route({ method: "POST", path: "/playout/channels" }).input(EnsureChannelInput).output(ChannelMeta);

// ---------------------------------------------------------------------------
// data — the external-producer surface (design doc §11), plain REST via OpenAPI
// ---------------------------------------------------------------------------
const dataPublish = oc
  .route({ method: "POST", path: "/data/{feedId}" })
  .input(PublishFeedInput.extend({ feedId: FeedId }))
  .output(DataFeed);
const dataGet = oc
  .route({ method: "GET", path: "/data/{feedId}" })
  .input(z.object({ feedId: FeedId }))
  .output(DataFeed);
const dataList = oc.route({ method: "GET", path: "/data" }).output(z.array(FeedSummary));

// ---------------------------------------------------------------------------
// system
// ---------------------------------------------------------------------------
const systemHealth = oc.route({ method: "GET", path: "/system/health" }).output(z.object({ ok: z.boolean() }));
const systemInfo = oc.route({ method: "GET", path: "/system/info" }).output(
  z.object({
    version: z.string(),
    startedAt: z.number(),
    port: z.number(),
    lanUrls: z.array(z.string()),
  }),
);
const ConnectionSummary = z.object({
  clientId: z.string(),
  role: z.string(),
  name: z.string().optional(),
  subscriptions: z.array(z.string()),
});
// Cheap operational confidence that the output is actually being watched —
// backs the control panel's status strip (design doc §9/§13).
const systemConnections = oc.route({ method: "GET", path: "/system/connections" }).output(z.array(ConnectionSummary));

export const contract = {
  library: {
    folders: {
      list: foldersList,
      create: foldersCreate,
      rename: foldersRename,
      move: foldersMove,
      remove: foldersRemove,
      reorder: foldersReorder,
    },
    rundowns: {
      list: rundownsList,
      create: rundownsCreate,
      rename: rundownsRename,
      move: rundownsMove,
      remove: rundownsRemove,
      duplicate: rundownsDuplicate,
      reorder: rundownsReorder,
    },
    items: {
      listByRundown: itemsListByRundown,
      create: itemsCreate,
      update: itemsUpdate,
      reorder: itemsReorder,
      remove: itemsRemove,
      duplicate: itemsDuplicate,
    },
  },
  templates: {
    list: templatesList,
  },
  playout: {
    play: playoutPlay,
    update: playoutUpdate,
    stop: playoutStop,
    clear: playoutClear,
    channels: {
      list: channelsList,
      ensure: channelsEnsure,
    },
  },
  data: {
    publish: dataPublish,
    get: dataGet,
    list: dataList,
  },
  system: {
    health: systemHealth,
    info: systemInfo,
    connections: systemConnections,
  },
};
