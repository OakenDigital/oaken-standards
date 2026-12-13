import { existsSync } from "node:fs";
import path from "node:path";
import { readConfigFile } from "../config.js";
import { loadManifests, orderModules } from "../manifest.js";
import { log, paint } from "../output.js";
import { CONFIG_FILE } from "../paths.js";

export function runModules({ cwd }: { cwd: string }): number {
  const manifests = loadManifests();
  let enabled: string[] = [];
  if (existsSync(path.join(cwd, CONFIG_FILE))) {
    const raw = readConfigFile(cwd) as { modules?: string[] };
    enabled = raw.modules ?? [];
  }
  for (const id of orderModules([...manifests.keys()], manifests)) {
    const m = manifests.get(id)!;
    const mark = id === "core" || enabled.includes(id) ? paint("green", "●") : paint("dim", "○");
    const group = m.group ? paint("dim", ` [${m.group}]`) : "";
    log.info(`${mark} ${paint("bold", id)}${group} — ${m.description}`);
    if (m.requiresConfig?.length) log.dim(`    needs: ${m.requiresConfig.join(", ")}`);
  }
  return 0;
}
