import { resolveConfig, validateConfig, readConfigFile, type OakenConfig, type ResolvedConfig } from "./config.js";
import { readLock, type Lock } from "./lock.js";
import { loadManifests, orderModules, type Manifest } from "./manifest.js";
import { planProject, type Action } from "./plan.js";
import { renderProject, type RenderedFile } from "./render.js";
import { VERSION } from "./version.js";

export interface Project {
  cwd: string;
  config: OakenConfig;
  resolved: ResolvedConfig;
  manifests: Map<string, Manifest>;
  lock: Lock | undefined;
}

export function loadProject(cwd: string): Project {
  const manifests = loadManifests();
  const config = validateConfig(readConfigFile(cwd), manifests);
  return { cwd, config, resolved: resolveConfig(config), manifests, lock: readLock(cwd) };
}

export function renderFor(project: Pick<Project, "resolved" | "manifests">): RenderedFile[] {
  return renderProject(project.resolved, project.manifests, VERSION);
}

export function planFor(project: Project, force = false): { rendered: RenderedFile[]; actions: Action[] } {
  const rendered = renderFor(project);
  return { rendered, actions: planProject({ cwd: project.cwd, rendered, lock: project.lock, force }) };
}

export function lockBase(project: Pick<Project, "resolved" | "manifests">) {
  return { version: VERSION, modules: orderModules(project.resolved.modules, project.manifests) };
}
