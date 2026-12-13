import * as p from "@clack/prompts";
import { resolveConfig, validateConfig, writeConfigFile, isTruthyPath, type OakenConfig } from "../config.js";
import { log } from "../output.js";
import { loadProject } from "../project.js";
import { syncProject } from "./sync.js";

export interface AddOptions {
  cwd: string;
  modules: string[];
  dryRun?: boolean;
}

function setPath(target: Record<string, unknown>, dotted: string, value: unknown): void {
  const keys = dotted.split(".");
  let cur = target;
  for (const key of keys.slice(0, -1)) {
    if (!cur[key] || typeof cur[key] !== "object") cur[key] = {};
    cur = cur[key] as Record<string, unknown>;
  }
  cur[keys[keys.length - 1]!] = value;
}

export async function runAdd(options: AddOptions): Promise<number> {
  const project = loadProject(options.cwd);
  const { manifests } = project;
  const config: OakenConfig = structuredClone(project.config);

  for (const id of options.modules) {
    const manifest = manifests.get(id);
    if (!manifest) {
      log.fail(`Unknown module "${id}". Run \`oaken modules\` to list them.`);
      return 1;
    }
    if (config.modules.includes(id)) {
      log.warn(`"${id}" is already enabled.`);
      continue;
    }
    if (manifest.group) {
      config.modules = config.modules.filter((m) => manifests.get(m)?.group !== manifest.group);
    }
    config.modules.push(id);

    for (const key of manifest.requiresConfig ?? []) {
      if (isTruthyPath(config, key)) continue;
      if (!process.stdin.isTTY) {
        log.fail(`Module "${id}" needs \`${key}\` in oaken.config.json. Add it and run \`oaken sync\`.`);
        return 1;
      }
      const value = await p.text({ message: `${key} (required by ${id})`, validate: (v) => (v ? undefined : "Required") });
      if (p.isCancel(value)) return 1;
      setPath(config as unknown as Record<string, unknown>, key, value);
    }
  }

  const validated = validateConfig(config, manifests);
  const next = { ...project, config: validated, resolved: resolveConfig(validated) };
  const code = syncProject(next, { cwd: options.cwd, dryRun: options.dryRun });
  if (code === 0 && !options.dryRun) writeConfigFile(options.cwd, validated);
  return code;
}
