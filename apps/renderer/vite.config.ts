import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Base "/render/" so this SPA's built assets sit under a path prefix the
// server can mount alongside the control panel on the same origin — see
// design doc §14 (no proxying, one origin, one code path).
export default defineConfig({
  base: "/render/",
  plugins: [react(), tailwindcss()],
  server: {
    port: 5174,
    proxy: {
      "/rpc": "http://localhost:9350",
      "/api": "http://localhost:9350",
      "/ws": { target: "ws://localhost:9350", ws: true },
    },
  },
  build: {
    outDir: "dist",
  },
});
