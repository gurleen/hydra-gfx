import { defineManifest } from "@hydra/template-kit/manifest";
import { z } from "zod";

export const manifest = defineManifest({
  id: "lower-third",
  name: "Lower Third",
  description: "Two-line name strap, bottom left",
  schema: z.object({
    primary: z.string().default("").meta({ label: "Line 1" }),
    secondary: z.string().default("").meta({ label: "Line 2" }),
    accent: z.string().default("#c8102e").meta({ widget: "color" }),
    align: z.enum(["left", "center"]).default("left"),
  }),
  defaultLayer: 10,
  outTimeoutMs: 1500, // server force-removes the run if the renderer
  // doesn't signal outComplete within this window
  previews: [{ name: "Default", props: { primary: "Jane Doe", secondary: "Reporter" } }],
});
