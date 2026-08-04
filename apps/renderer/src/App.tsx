import { RendererIndex } from "./RendererIndex";
import { RendererRoot } from "./RendererRoot";

/**
 * Route: `/render/:channelId` (base is "/render/", see vite.config.ts). No
 * router dependency needed for two routes — parsed directly from the path.
 */
export function App() {
  const path = location.pathname.replace(/^\/render\/?/, "");
  const channelId = path.split("/").filter(Boolean)[0];

  if (!channelId) return <RendererIndex />;
  return <RendererRoot channelId={channelId} />;
}
