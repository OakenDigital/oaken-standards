import { existsSync, readFileSync } from "node:fs";
import { CHANGELOG_PATH } from "./paths.js";
import { compareVersions } from "./version.js";

/** Returns CHANGELOG sections newer than `from` and up to and including `to`. */
export function changesBetween(from: string, to: string, file = CHANGELOG_PATH): string {
  if (!existsSync(file)) return "";
  const sections = readFileSync(file, "utf8").split(/^(?=## \[?\d+\.\d+\.\d+)/m);
  return sections
    .filter((section) => {
      const match = /^## \[?(\d+\.\d+\.\d+)/.exec(section);
      if (!match) return false;
      return compareVersions(match[1]!, from) > 0 && compareVersions(match[1]!, to) <= 0;
    })
    .join("")
    .trim();
}
