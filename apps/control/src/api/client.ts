import { contract } from "@hydra/protocol";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import type { ContractRouterClient } from "@orpc/contract";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";

const link = new RPCLink({ url: `${location.origin}/rpc` });

export const client: ContractRouterClient<typeof contract> = createORPCClient(link);

/** `orpc.library.folders.list.queryOptions()`, `orpc.playout.play.mutationOptions()`, etc. */
export const orpc = createTanstackQueryUtils(client);
