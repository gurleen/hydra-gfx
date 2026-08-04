#!/usr/bin/env bun
// Compiles apps/server into the per-target sidecar binary Tauri's
// `bundle.externalBin` expects: binaries/hydra-server-<rust-target-triple>
// (design doc §14). Run before `tauri dev` / `tauri build`.
import { $ } from "bun";

const rustTriple = (await $`rustc -vV`.text())
  .split("\n")
  .find((line) => line.startsWith("host:"))
  ?.split(":")[1]
  ?.trim();

if (!rustTriple) {
  console.error("Couldn't determine the Rust target triple — is `rustc` installed?");
  process.exit(1);
}

const ext = rustTriple.includes("windows") ? ".exe" : "";
const outfile = `src-tauri/binaries/hydra-server-${rustTriple}${ext}`;

console.log(`Building sidecar for ${rustTriple} -> ${outfile}`);
await $`bun build --compile --outfile ${outfile} ../server/src/index.ts`;
