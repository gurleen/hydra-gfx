import { existsSync } from "node:fs";
import { join } from "node:path";

export interface StaticApp {
  /** Absolute path to the app's `vite build` output directory. */
  distDir: string;
  /** URL path prefix this app is mounted at ("/" for control, "/render" for renderer). */
  prefix: string;
}

/**
 * Serves a built Vite SPA: static files as-is, anything else under the
 * prefix falls back to index.html (client-side routing). Returns undefined
 * if the request isn't under this app's prefix, or if the app hasn't been
 * built yet (dev loop runs Vite separately — design doc §14).
 */
export async function serveStaticApp(app: StaticApp, pathname: string): Promise<Response | undefined> {
  if (!existsSync(join(app.distDir, "index.html"))) return undefined;

  const withinPrefix = app.prefix === "/" ? pathname : pathname === app.prefix || pathname.startsWith(`${app.prefix}/`);
  if (!withinPrefix) return undefined;

  const relative = app.prefix === "/" ? pathname : pathname.slice(app.prefix.length) || "/";
  const filePath = join(app.distDir, relative === "/" ? "index.html" : relative);

  const file = Bun.file(filePath);
  if (await file.exists()) return new Response(file);

  return new Response(Bun.file(join(app.distDir, "index.html")));
}
