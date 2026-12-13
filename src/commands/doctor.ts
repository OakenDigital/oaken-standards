import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { log } from "../output.js";
import { CONFIG_FILE, CONFLICT_SUFFIX } from "../paths.js";
import { loadProject, renderFor } from "../project.js";
import { compareVersions, VERSION } from "../version.js";

export function commandVersion(cmd: string, args = ["--version"]): string | undefined {
  try {
    return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim().split("\n")[0];
  } catch {
    return undefined;
  }
}

/** Keys present in a dotenv file. Values are never read into memory beyond this parse. */
export function envKeys(file: string): Set<string> {
  if (!existsSync(file)) return new Set();
  const keys = readFileSync(file, "utf8")
    .split("\n")
    .map((line) => /^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=\s*\S/.exec(line)?.[1])
    .filter((k): k is string => Boolean(k));
  return new Set(keys);
}

export function runDoctor({ cwd }: { cwd: string }): number {
  let failures = 0;
  const fail = (msg: string) => {
    failures += 1;
    log.fail(msg);
  };

  log.heading("Tools");
  const node = process.versions.node;
  if (compareVersions(node, "20.12.0") >= 0) log.ok(`Node ${node}`);
  else fail(`Node ${node} is too old; need 20.12 or newer`);
  const pnpm = commandVersion("pnpm");
  if (pnpm) log.ok(`pnpm ${pnpm}`);
  else fail("pnpm not found. Run `corepack enable`.");
  const gh = commandVersion("gh");
  if (!gh) log.warn("GitHub CLI (gh) not found. Needed to open PRs: `brew install gh`.");
  else if (commandVersion("gh", ["auth", "status"]) === undefined) log.warn("gh is installed but not signed in: `gh auth login`.");
  else log.ok("gh signed in");

  if (!existsSync(path.join(cwd, CONFIG_FILE))) {
    log.warn(`No ${CONFIG_FILE} here. Run \`oaken init\` to add the standards.`);
    return failures ? 1 : 0;
  }

  log.heading("Project");
  let project;
  try {
    project = loadProject(cwd);
    log.ok(`${CONFIG_FILE} is valid (${project.resolved.modules.join(", ")})`);
  } catch (error) {
    fail((error as Error).message);
    return 1;
  }

  if (!project.lock) fail("No .oaken/lock.json. Run `oaken sync` and commit it.");
  else if (project.lock.version !== VERSION) log.warn(`Pinned to ${project.lock.version}; this tool is ${VERSION}.`);
  else log.ok(`Pinned to ${VERSION}`);

  const leftovers = renderFor(project)
    .map((f) => `${f.target}${CONFLICT_SUFFIX}`)
    .filter((copy) => existsSync(path.join(cwd, copy)));
  if (leftovers.length) fail(`Unmerged ${CONFLICT_SUFFIX} copies: ${leftovers.join(", ")}`);

  for (const tool of project.resolved.cloud.cliTools) {
    if (commandVersion(tool)) log.ok(`${tool} installed`);
    else log.warn(`${tool} not installed (listed in cloud.cliTools)`);
  }

  log.heading("Environment (.env.local)");
  const required = [...project.manifests.values()]
    .filter((m) => project.resolved.modules.includes(m.id))
    .flatMap((m) => m.env ?? [])
    .filter((e) => e.required);
  const envFile = path.join(cwd, ".env.local");
  if (!required.length) log.ok("No required variables for the enabled modules.");
  else if (!existsSync(envFile)) log.warn(`No .env.local. Copy .env.example and fill in: ${required.map((e) => e.name).join(", ")}`);
  else {
    const keys = envKeys(envFile);
    const missing = required.filter((e) => !keys.has(e.name));
    if (missing.length) for (const e of missing) log.warn(`${e.name} missing — ${e.description}`);
    else log.ok(`All ${required.length} required variables are set`);
  }

  log.info("");
  if (failures) log.fail(`${failures} problem${failures > 1 ? "s" : ""} found.`);
  else log.ok("No blocking problems.");
  return failures ? 1 : 0;
}
