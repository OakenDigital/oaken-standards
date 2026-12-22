import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

// Resolves to the package root from both src/ (tests, tsx) and dist/ (published build).
export const PACKAGE_ROOT = path.resolve(here, "..");
export const MODULES_DIR = path.join(PACKAGE_ROOT, "modules");
export const MACHINE_DIR = path.join(PACKAGE_ROOT, "machine");
export const SKILLS_DIR = path.join(PACKAGE_ROOT, "skills");
export const CHANGELOG_PATH = path.join(PACKAGE_ROOT, "CHANGELOG.md");

export const CONFIG_FILE = "oaken.config.json";
export const LOCK_FILE = ".oaken/lock.json";
export const CONFLICT_SUFFIX = ".oaken-new";
/** Gitignored per-machine build settings for iOS projects; the iOS counterpart of `.env.local`. */
export const IOS_LOCAL_CONFIG = "Config/Local.xcconfig";
export const PACKAGE_NAME = "@oakendigital/standards";

/** How to run this same copy of the CLI again: the registry package, or a local clone's build. */
export function cliCommand(version: string): string {
  if (PACKAGE_ROOT.split(path.sep).includes("node_modules")) return `pnpm dlx ${PACKAGE_NAME}@${version}`;
  return `node ${path.join(PACKAGE_ROOT, "dist", "cli.js")}`;
}
