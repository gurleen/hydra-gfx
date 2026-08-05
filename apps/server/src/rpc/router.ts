import { contract } from "@hydra/protocol";
import { ORPCError, implement } from "@orpc/server";
import { listLanAddresses } from "../system/lan";
import { listTemplateMeta, requireManifest } from "../templates/registry";
import type { RpcContext } from "./context";

const os = implement(contract).$context<RpcContext>();

// ---------------------------------------------------------------------------
// library.folders
// ---------------------------------------------------------------------------
const foldersList = os.library.folders.list.handler(({ context }) => context.library.listFolders());
const foldersCreate = os.library.folders.create.handler(({ input, context }) => context.library.createFolder(input));
const foldersRename = os.library.folders.rename.handler(({ input, context }) => context.library.renameFolder(input.id, input.name));
const foldersMove = os.library.folders.move.handler(({ input, context }) =>
  context.library.moveFolder(input.id, input.parentId, input.sort),
);
const foldersRemove = os.library.folders.remove.handler(async ({ input, context }) => {
  await context.library.removeFolder(input.id);
  return { ok: true };
});
const foldersReorder = os.library.folders.reorder.handler(({ input, context }) =>
  context.library.reorderFolders(input.parentId, input.orderedIds),
);

// ---------------------------------------------------------------------------
// library.rundowns
// ---------------------------------------------------------------------------
const rundownsList = os.library.rundowns.list.handler(({ context }) => context.library.listRundowns());
const rundownsCreate = os.library.rundowns.create.handler(({ input, context }) => context.library.createRundown(input));
const rundownsRename = os.library.rundowns.rename.handler(({ input, context }) =>
  context.library.renameRundown(input.id, input.name),
);
const rundownsMove = os.library.rundowns.move.handler(({ input, context }) =>
  context.library.moveRundown(input.id, input.folderId, input.sort),
);
const rundownsRemove = os.library.rundowns.remove.handler(async ({ input, context }) => {
  await context.library.removeRundown(input.id);
  return { ok: true };
});
const rundownsDuplicate = os.library.rundowns.duplicate.handler(({ input, context }) =>
  context.library.duplicateRundown(input.id, input.name),
);
const rundownsReorder = os.library.rundowns.reorder.handler(({ input, context }) =>
  context.library.reorderRundowns(input.folderId, input.orderedIds),
);

// ---------------------------------------------------------------------------
// library.items — props are validated against the template's schema at
// every write, per design doc §5.
// ---------------------------------------------------------------------------
const itemsListByRundown = os.library.items.listByRundown.handler(({ input, context }) =>
  context.library.listItemsByRundown(input.rundownId),
);
const itemsCreate = os.library.items.create.handler(({ input, context }) => {
  const manifest = requireManifest(input.templateId);
  const props = manifest.schema.parse(input.props) as Record<string, unknown>;
  return context.library.createItem({ ...input, props });
});
const itemsUpdate = os.library.items.update.handler(async ({ input, context }) => {
  if (input.props !== undefined) {
    const existing = await context.library.getItem(input.id);
    if (!existing) throw new ORPCError("NOT_FOUND", { message: `item ${input.id} not found` });
    const manifest = requireManifest(existing.templateId);
    const merged = manifest.schema.parse({ ...existing.props, ...input.props }) as Record<string, unknown>;
    return context.library.updateItem(input.id, { ...input, props: merged });
  }
  return context.library.updateItem(input.id, input);
});
const itemsReorder = os.library.items.reorder.handler(({ input, context }) =>
  context.library.reorderItems(input.rundownId, input.orderedItemIds),
);
const itemsRemove = os.library.items.remove.handler(async ({ input, context }) => {
  await context.library.removeItem(input.id);
  return { ok: true };
});
const itemsDuplicate = os.library.items.duplicate.handler(({ input, context }) => context.library.duplicateItem(input.id));

// ---------------------------------------------------------------------------
// templates
// ---------------------------------------------------------------------------
const templatesList = os.templates.list.handler(() => listTemplateMeta());

// ---------------------------------------------------------------------------
// playout
// ---------------------------------------------------------------------------
const playoutPlay = os.playout.play.handler(({ input, context }) =>
  context.engine.play(input.channelId, {
    templateId: input.templateId,
    props: input.props,
    layer: input.layer,
    itemId: input.itemId,
  }),
);
const playoutUpdate = os.playout.update.handler(({ input, context }) =>
  context.engine.update(input.channelId, { layer: input.layer, props: input.props, mode: input.mode }),
);
const playoutStop = os.playout.stop.handler(({ input, context }) => context.engine.stop(input.channelId, input.layer));
const playoutClear = os.playout.clear.handler(({ input, context }) => context.engine.clear(input.channelId, input.hard));
const channelsList = os.playout.channels.list.handler(({ context }) => context.engine.listChannels());
const channelsEnsure = os.playout.channels.ensure.handler(({ input, context }) => context.engine.ensureChannel(input.id, input.name));

// ---------------------------------------------------------------------------
// data
// ---------------------------------------------------------------------------
const dataPublish = os.data.publish.handler(({ input, context }) => context.feeds.publishFeed(input.feedId, input.data));
const dataGet = os.data.get.handler(({ input, context }) => {
  const feed = context.feeds.get(input.feedId);
  if (!feed) throw new ORPCError("NOT_FOUND", { message: `feed "${input.feedId}" not found` });
  return feed;
});
const dataList = os.data.list.handler(({ context }) => context.feeds.list());

// ---------------------------------------------------------------------------
// system
// ---------------------------------------------------------------------------
const systemHealth = os.system.health.handler(() => ({ ok: true }));
const systemInfo = os.system.info.handler(({ context }) => ({
  version: "0.1.0",
  startedAt: context.startedAt,
  port: context.config.port,
  lanUrls: listLanAddresses().map((addr) => `http://${addr}:${context.config.port}`),
}));
const systemConnections = os.system.connections.handler(({ context }) => context.hub.listConnections());

export const router = os.router({
  library: {
    folders: { list: foldersList, create: foldersCreate, rename: foldersRename, move: foldersMove, remove: foldersRemove, reorder: foldersReorder },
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
  templates: { list: templatesList },
  playout: {
    play: playoutPlay,
    update: playoutUpdate,
    stop: playoutStop,
    clear: playoutClear,
    channels: { list: channelsList, ensure: channelsEnsure },
  },
  data: { publish: dataPublish, get: dataGet, list: dataList },
  system: { health: systemHealth, info: systemInfo, connections: systemConnections },
});
