import type { ChannelMeta } from "@hydra/protocol";
import { useEffect, useState } from "react";

/**
 * `/render` index: lists channels with copy-URL buttons for OBS setup —
 * "what do you paste into OBS" is the whole ballgame (design doc §10/§14).
 */
export function RendererIndex() {
  const [channels, setChannels] = useState<ChannelMeta[] | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/playout/channels")
      .then((r) => r.json())
      .then(setChannels)
      .catch(() => setChannels([]));
  }, []);

  function urlFor(channelId: string): string {
    return `${location.origin}/render/${channelId}`;
  }

  async function copy(channelId: string) {
    await navigator.clipboard.writeText(urlFor(channelId));
    setCopied(channelId);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <div className="min-h-screen bg-hydra-bg p-8 font-sans text-hydra-text">
      <h1 className="mb-1 text-xl font-bold">Hydra/GFX Renderer</h1>
      <p className="mb-6 text-sm text-hydra-muted">
        Add a Browser Source in OBS pointed at one of these URLs. Canvas resolution, custom CSS blank, "Shutdown source
        when not visible" off, "Refresh browser when scene becomes active" off.
      </p>
      <div className="flex flex-col gap-2">
        {channels === null && <div className="text-sm text-hydra-muted">Loading…</div>}
        {channels?.map((c) => (
          <div key={c.id} className="flex items-center justify-between rounded-md border border-hydra-border p-3">
            <div>
              <div className="font-medium">{c.name}</div>
              <div className="font-mono text-xs text-hydra-muted">{urlFor(c.id)}</div>
            </div>
            <button
              type="button"
              onClick={() => copy(c.id)}
              className="rounded-md border border-hydra-border px-3 py-1.5 text-sm hover:bg-white/5"
            >
              {copied === c.id ? "Copied!" : "Copy URL"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
