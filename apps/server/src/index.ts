import { loadConfig } from "./config";
import { FeedsService } from "./data/feeds-service";
import { createDb, runMigrations } from "./db/client";
import { buildFetchHandler } from "./http/server";
import { PlayoutEngine } from "./playout/engine";
import type { RpcContext } from "./rpc/context";
import { ChannelsRepo } from "./repo/channels";
import { FeedsRepo } from "./repo/feeds";
import { LibraryRepo } from "./repo/library";
import { listLanAddresses } from "./system/lan";
import { Hub } from "./ws/hub";

async function main() {
  const config = loadConfig();
  const startedAt = Date.now();

  const db = createDb(config.dbPath);
  await runMigrations(db);

  const library = new LibraryRepo(db);
  const channelsRepo = new ChannelsRepo(db);
  const feedsRepo = new FeedsRepo(db);

  // Hub and engine reference each other only through the `publish` callbacks
  // wired up below, so construction order doesn't matter beyond that. `hub`
  // is assigned once, but only after the closures below are created.
  // eslint-disable-next-line prefer-const
  let hub!: Hub;
  const engine = new PlayoutEngine(
    channelsRepo,
    (channelId, state) => hub.broadcastChannelState(channelId, state),
    (channelId) => hub.hasRendererOnChannel(channelId),
  );
  const feeds = new FeedsService(feedsRepo, (feedId, data, rev) => hub.broadcastFeed(feedId, data, rev));
  hub = new Hub(engine, feeds);

  await engine.bootstrap();
  await feeds.bootstrap();

  const makeContext = (): RpcContext => ({ library, engine, feeds, hub, config, startedAt });
  const fetchHandler = buildFetchHandler(config, makeContext);

  const server = Bun.serve({
    port: config.port,
    hostname: config.bindAll ? "0.0.0.0" : "127.0.0.1",
    idleTimeout: 0,
    async fetch(req, srv) {
      const url = new URL(req.url);
      if (url.pathname === "/ws") {
        const upgraded = srv.upgrade(req, { data: { clientId: "", role: "unknown", subscriptions: new Set() } });
        if (upgraded) return undefined;
        return new Response("WebSocket upgrade failed", { status: 400 });
      }
      return fetchHandler(req);
    },
    websocket: hub.websocketHandlers,
  });

  hub.bindServer(server);

  const lan = listLanAddresses();
  console.log(`[hydra-server] listening on http://${server.hostname}:${server.port}`);
  console.log(`[hydra-server] data dir: ${config.dataDir}`);
  if (config.bindAll && lan.length > 0) {
    console.log(`[hydra-server] LAN URLs (for OBS on another machine):`);
    for (const addr of lan) console.log(`  http://${addr}:${config.port}/render/program`);
  }

  const shutdown = () => {
    console.log("\n[hydra-server] shutting down");
    server.stop();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("[hydra-server] fatal error during startup", err);
  process.exit(1);
});
