import { join } from "node:path";
import { contract } from "@hydra/protocol";
import { OpenAPIGenerator } from "@orpc/openapi";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { RPCHandler } from "@orpc/server/fetch";
import { ZodToJsonSchemaConverter, experimental_ZodSmartCoercionPlugin as ZodSmartCoercionPlugin } from "@orpc/zod/zod4";
import type { ServerConfig } from "../config";
import type { RpcContext } from "../rpc/context";
import { router } from "../rpc/router";
import { serveStaticApp } from "./static";
import type { Hub } from "../ws/hub";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function buildFetchHandler(
  config: ServerConfig,
  makeContext: () => RpcContext,
  hub: Hub,
): (req: Request) => Promise<Response> {
  const rpcHandler = new RPCHandler(router);
  const openApiHandler = new OpenAPIHandler(router, {
    plugins: [new ZodSmartCoercionPlugin()],
  });
  const openApiGenerator = new OpenAPIGenerator({ schemaConverters: [new ZodToJsonSchemaConverter()] });

  const controlDist = join(import.meta.dir, "../../../control/dist");
  const rendererDist = join(import.meta.dir, "../../../renderer/dist");

  return async function fetchHandler(req: Request): Promise<Response> {
    const url = new URL(req.url);

    if (req.method === "OPTIONS" && (url.pathname.startsWith("/api") || url.pathname.startsWith("/rpc"))) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === "/api/spec.json") {
      const spec = await openApiGenerator.generate(contract, {
        info: { title: "Hydra/GFX", version: "0.1.0" },
        servers: [{ url: `http://localhost:${config.port}/api` }],
      });
      return Response.json(spec, { headers: CORS_HEADERS });
    }

    if (url.pathname.startsWith("/rpc")) {
      const { matched, response } = await rpcHandler.handle(req, { prefix: "/rpc", context: makeContext() });
      if (matched) return withHeaders(response, CORS_HEADERS);
    }

    if (url.pathname.startsWith("/api")) {
      const { matched, response } = await openApiHandler.handle(req, { prefix: "/api", context: makeContext() });
      if (matched) return withHeaders(response, CORS_HEADERS);
    }

    if (url.pathname === "/render" || url.pathname === "/render/") {
      const rendererIndex = await serveStaticApp({ distDir: rendererDist, prefix: "/render" }, "/render/");
      if (rendererIndex) return rendererIndex;
    }

    const rendererResponse = await serveStaticApp({ distDir: rendererDist, prefix: "/render" }, url.pathname);
    if (rendererResponse) return rendererResponse;

    const controlResponse = await serveStaticApp({ distDir: controlDist, prefix: "/" }, url.pathname);
    if (controlResponse) return controlResponse;

    return new Response(devFallbackHtml(url), { headers: { "Content-Type": "text/html" } });
  };
}

function withHeaders(response: Response, headers: Record<string, string>): Response {
  const merged = new Headers(response.headers);
  for (const [k, v] of Object.entries(headers)) merged.set(k, v);
  return new Response(response.body, { status: response.status, headers: merged });
}

function devFallbackHtml(url: URL): string {
  return `<!doctype html><html><body style="font-family:system-ui;padding:2rem;background:#0b0d10;color:#e6e8eb">
    <h1>Hydra/GFX server is running</h1>
    <p>No built frontend found for <code>${url.pathname}</code>.</p>
    <p>Run <code>bun run --cwd apps/control dev</code> / <code>bun run --cwd apps/renderer dev</code> for the dev servers,
    or <code>bun run build</code> to produce static assets this server can serve directly.</p>
    <p>API: <a href="/api/spec.json" style="color:#c8102e">/api/spec.json</a> &middot; Health:
    <a href="/rpc/system/health" style="color:#c8102e">/rpc/system/health</a></p>
  </body></html>`;
}
