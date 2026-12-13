import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));

// Resolves to the package root from both src/ (tests, tsx) and dist/ (published build).
export const PACKAGE_ROOT = path.resolve(here, "..");
export const MODULES_DIR = path.join(PACKAGE_ROOT, "modules");
export const MACHINE_DIR = path.join(PACKAGE_ROOT, "machine");
export const CHANGELOG_PATH = path.join(PACKAGE_ROOT, "CHANGELOG.md");

export const CONFIG_FILE = "oaken.config.json";
export const LOCK_FILE = ".oaken/lock.json";
export const CONFLICT_SUFFIX = ".oaken-new";
export const PACKAGE_NAME = "@oakendigital/standards";
