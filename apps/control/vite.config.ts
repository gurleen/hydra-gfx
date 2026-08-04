import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Control panel is mounted at "/" (root) by the server, alongside the
// renderer at "/render" — see design doc §14 (same-origin, no proxying).
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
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
