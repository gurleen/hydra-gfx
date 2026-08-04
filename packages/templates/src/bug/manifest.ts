import { defineManifest } from "@hydra/template-kit/manifest";
import { z } from "zod";

export const manifest = defineManifest({
  id: "bug",
  name: "Bug",
  description: "Persistent corner mark, e.g. a network or event bug",
  schema: z.object({
    text: z.string().default("HYDRA").meta({ label: "Text" }),
    corner: z
      .enum(["top-left", "top-right", "bottom-left", "bottom-right"])
      .default("top-right")
      .meta({ widget: "segmented" }),
    opacity: z.number().min(0.1).max(1).default(0.9).meta({ widget: "slider", min: 0.1, max: 1, step: 0.05 }),
    showClock: z.boolean().default(false).meta({ label: "Show clock" }),
  }),
  defaultLayer: 20,
  outTimeoutMs: 500,
  previews: [{ name: "Default", props: { text: "LIVE" } }],
  hasCustomControl: true,
});
