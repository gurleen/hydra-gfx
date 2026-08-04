import { mkdirSync } from "node:fs";
import { join } from "node:path";

export interface ServerConfig {
  port: number;
  dataDir: string;
  dbPath: string;
  bindAll: boolean; // bind 0.0.0.0 so OBS on another machine can reach /render/*
}

function argValue(args: string[], flag: string): string | undefined {
  const idx = args.indexOf(flag);
  if (idx === -1) return undefined;
  return args[idx + 1];
}

export function loadConfig(argv: string[] = process.argv.slice(2)): ServerConfig {
  const port = Number(argValue(argv, "--port") ?? process.env.HYDRA_PORT ?? 9350);
  const dataDir = argValue(argv, "--data-dir") ?? process.env.HYDRA_DATA_DIR ?? join(process.cwd(), "data");
  const localhostOnly = argv.includes("--localhost-only") || process.env.HYDRA_LOCALHOST_ONLY === "1";

  mkdirSync(dataDir, { recursive: true });

  return {
    port,
    dataDir,
    dbPath: join(dataDir, "hydra.db"),
    bindAll: !localhostOnly,
  };
}
