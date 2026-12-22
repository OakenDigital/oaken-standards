import { readFileSync } from "node:fs";
import { resolveConfig, validateConfig } from "../src/config.js";
import { loadManifests } from "../src/manifest.js";
import { renderProject, type RenderedFile } from "../src/render.js";

export const FIXTURES = ["full", "minimal", "neon-uat", "ios"] as const;
export const TEST_VERSION = "0.0.0-test";
export const manifests = loadManifests();

export function renderFixture(name: string): RenderedFile[] {
  const raw = JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));
  return renderProject(resolveConfig(validateConfig(raw, manifests)), manifests, TEST_VERSION);
}
