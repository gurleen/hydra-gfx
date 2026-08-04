import type { ServerConfig } from "../config";
import type { FeedsService } from "../data/feeds-service";
import type { PlayoutEngine } from "../playout/engine";
import type { LibraryRepo } from "../repo/library";
import type { Hub } from "../ws/hub";

export interface RpcContext {
  library: LibraryRepo;
  engine: PlayoutEngine;
  feeds: FeedsService;
  hub: Hub;
  config: ServerConfig;
  startedAt: number;
}
