import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { log, paint } from "../output.js";
import { MACHINE_DIR, SKILLS_DIR } from "../paths.js";
import { compareVersions } from "../version.js";
import { commandVersion } from "./doctor.js";

const NPMRC_LINES = [
  "@oakendigital:registry=https://npm.pkg.github.com",
  "//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}",
];

export interface SetupMachineOptions {
  writeNpmrc?: boolean;
  installSkill?: boolean;
  /** Home directory for ~/.npmrc and the skill folders; replaceable in tests. */
  home?: string;
}

const SKILL_NAME = "oaken-standards";
/** Personal skill folders Cursor and Claude Code load in every project. */
const SKILL_HOMES = [".cursor/skills", ".claude/skills"];

/** Installs or reports the agent skill that runs `oaken init --agent` when told to use Oaken Standards. */
function checkSkill(home: string, install: boolean): void {
  const source = path.join(SKILLS_DIR, SKILL_NAME, "SKILL.md");
  if (!existsSync(source)) return;
  const skill = readFileSync(source, "utf8");
  for (const dir of SKILL_HOMES) {
    const target = path.join(home, dir, SKILL_NAME, "SKILL.md");
    const shown = `~/${dir}/${SKILL_NAME}`;
    const current = existsSync(target) ? readFileSync(target, "utf8") : undefined;
    if (current === skill) log.ok(`Oaken Standards skill in ${shown}`);
    else if (install) {
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, skill);
      log.ok(`${current === undefined ? "Installed" : "Updated"} the Oaken Standards skill in ${shown}`);
    } else {
      log.warn(`Oaken Standards skill ${current === undefined ? "not installed" : "out of date"} in ${shown}: rerun with --install-skill`);
    }
  }
}

function ghScopes(): string[] | undefined {
  try {
    const out = execFileSync("gh", ["auth", "status", "--active"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const line = /Token scopes:\s*(.*)/.exec(out)?.[1];
    return line ? line.split(",").map((s) => s.trim().replace(/'/g, "")) : [];
  } catch {
    return undefined;
  }
}

export function runSetupMachine(options: SetupMachineOptions): number {
  let failures = 0;
  const fail = (msg: string) => {
    failures += 1;
    log.fail(msg);
  };

  log.heading("Required to run oaken");
  if (compareVersions(process.versions.node, "20.12.0") >= 0) log.ok(`Node ${process.versions.node}`);
  else fail("Node 20.12 or newer is required");
  if (commandVersion("pnpm")) log.ok("pnpm");
  else fail("pnpm not found: `corepack enable`");

  const scopes = ghScopes();
  if (scopes === undefined) fail("GitHub CLI not signed in: `brew install gh && gh auth login`");
  else if (!scopes.some((s) => s === "read:packages" || s === "write:packages")) {
    fail("gh token lacks read:packages: `gh auth refresh -s read:packages`");
  } else log.ok("gh token can read packages");

  const home = options.home ?? os.homedir();
  const npmrc = path.join(home, ".npmrc");
  const current = existsSync(npmrc) ? readFileSync(npmrc, "utf8") : "";
  const missing = NPMRC_LINES.filter((line) => !current.includes(line));
  if (!missing.length) log.ok("~/.npmrc points @oakendigital at GitHub Packages");
  else if (options.writeNpmrc) {
    appendFileSync(npmrc, `${current && !current.endsWith("\n") ? "\n" : ""}${missing.join("\n")}\n`);
    log.ok("Added the @oakendigital registry to ~/.npmrc");
  } else fail("~/.npmrc is missing the @oakendigital registry. Rerun with --write-npmrc, or add:\n    " + missing.join("\n    "));

  if (process.env.NODE_AUTH_TOKEN) log.ok("NODE_AUTH_TOKEN is set");
  else fail('NODE_AUTH_TOKEN is not set. Add to ~/.zshrc: export NODE_AUTH_TOKEN="$(gh auth token)"');

  log.heading("Recommended");
  if (commandVersion("supabase")) log.ok("Supabase CLI");
  else log.warn("Supabase CLI not found: `brew install supabase/tap/supabase`");
  if (commandVersion("docker")) log.ok("Docker");
  else log.warn("Docker not found (needed for local Supabase)");
  if (existsSync(path.join(home, ".agentic", "agentic-engineering-config.json"))) log.ok("DinoStack installed");
  else log.dim("  DinoStack not installed (optional): https://docs.dinostack.ai");

  log.heading("Agent skill");
  log.dim('  Lets Cursor and Claude Code agents run setup when you say "use Oaken Standards".');
  checkSkill(home, options.installSkill ?? false);

  const rulesFile = path.join(MACHINE_DIR, "cursor-user-rules.md");
  if (existsSync(rulesFile)) {
    log.heading("Suggested Cursor user rules");
    log.dim("  Paste into Cursor → Settings → Rules → User Rules. They make every repo's AGENTS.md win over personal defaults.");
    log.info("");
    log.info(paint("dim", readFileSync(rulesFile, "utf8").trim()));
  }

  log.info("");
  if (failures) log.fail(`${failures} thing${failures > 1 ? "s" : ""} to fix before running oaken.`);
  else log.ok("This machine is ready.");
  return failures ? 1 : 0;
}
