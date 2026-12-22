import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import Handlebars from "handlebars";
import { parseBlocks, type Block } from "./blocks.js";
import { isTruthyPath, type ResolvedConfig } from "./config.js";
import { collectLinear, type LinearCatalog } from "./linear.js";
import { orderModules, type FileClass, type Manifest, type When } from "./manifest.js";
import { MODULES_DIR, PACKAGE_NAME } from "./paths.js";

export interface RenderedFile {
  target: string;
  class: FileClass;
  module: string;
  content: string;
  mode: number;
  blocks?: Block[];
}

export interface TemplateContext extends ResolvedConfig {
  oaken: { version: string; packageName: string };
  /** Linear statuses and labels required by the enabled modules. */
  linearCatalog: LinearCatalog;
  /** Environment variables declared by the enabled modules, in module order. */
  envCatalog: EnvVar[];
  /** Public env vars only: the iOS build settings that ship in the app bundle. */
  appSettings: EnvVar[];
  /** Per-file counter used by the {{rule}} helper. */
  __rules: { n: number };
}

export interface EnvVar {
  name: string;
  description: string;
  public: boolean;
  required: boolean;
  module: string;
}

/** Environment variables declared by the enabled modules whose `when` matches, in module order. */
export function envCatalogFor(config: ResolvedConfig, manifests: Map<string, Manifest>): EnvVar[] {
  return orderModules(config.modules, manifests).flatMap((id) =>
    (manifests.get(id)?.env ?? [])
      .filter((e) => whenMatches(e.when, config))
      .map((e) => ({
        name: e.name,
        description: e.description,
        public: e.public ?? false,
        required: e.required ?? false,
        module: id,
      })),
  );
}

function buildContext(config: ResolvedConfig, manifests: Map<string, Manifest>, version: string): TemplateContext {
  const ordered = orderModules(config.modules, manifests);
  const moduleTools = ordered.flatMap((id) => manifests.get(id)?.cliTools ?? []);
  const envCatalog = envCatalogFor(config, manifests);
  return {
    ...config,
    cloud: { ...config.cloud, cliTools: [...new Set([...config.cloud.cliTools, ...moduleTools])] },
    oaken: { version, packageName: PACKAGE_NAME },
    linearCatalog: collectLinear(manifests, ordered),
    envCatalog,
    appSettings: envCatalog.filter((e) => e.public),
    __rules: { n: 0 },
  };
}

/** Renders one shared partial from modules/_partials, e.g. for CLI output that must match the docs. */
export function renderPartial(
  name: string,
  config: ResolvedConfig,
  manifests: Map<string, Manifest>,
  version: string,
  modulesDir = MODULES_DIR,
): string {
  const hb = createEnv(modulesDir);
  return normalize(hb.compile(`{{> ${name}}}`, { noEscape: true })(buildContext(config, manifests, version)));
}

function createEnv(modulesDir: string): typeof Handlebars {
  const hb = Handlebars.create();

  hb.registerHelper("has", function (this: unknown, id: string, options: Handlebars.HelperOptions) {
    return (options.data.root as TemplateContext).modules.includes(id);
  });
  hb.registerHelper("hasAny", function (this: unknown, ...args: unknown[]) {
    const options = args.pop() as Handlebars.HelperOptions;
    const modules = (options.data.root as TemplateContext).modules;
    return args.some((id) => modules.includes(String(id)));
  });
  hb.registerHelper("rule", function (this: unknown, options: Handlebars.HelperOptions) {
    const counter = (options.data.root as TemplateContext).__rules;
    counter.n += 1;
    return `O${counter.n}`;
  });
  hb.registerHelper("eq", (a: unknown, b: unknown) => a === b);
  hb.registerHelper("or", (...args: unknown[]) => args.slice(0, -1).some(Boolean));
  hb.registerHelper("and", (...args: unknown[]) => args.slice(0, -1).every(Boolean));
  hb.registerHelper("not", (a: unknown) => !a);
  hb.registerHelper("join", (items: unknown, sep: unknown) =>
    Array.isArray(items) ? items.join(typeof sep === "string" ? sep : ", ") : "",
  );
  hb.registerHelper("codeList", (items: unknown) =>
    Array.isArray(items) ? items.map((i) => `\`${String(i)}\``).join(", ") : "",
  );
  hb.registerHelper("json", (value: unknown) => JSON.stringify(value));

  const partialsDir = path.join(modulesDir, "_partials");
  if (existsSync(partialsDir)) {
    for (const file of readdirSync(partialsDir)) {
      if (!file.endsWith(".hbs")) continue;
      hb.registerPartial(file.replace(/\.hbs$/, ""), readFileSync(path.join(partialsDir, file), "utf8"));
    }
  }
  return hb;
}

export function whenMatches(when: When | undefined, config: ResolvedConfig): boolean {
  if (!when) return true;
  if (when.module && !config.modules.includes(when.module)) return false;
  if (when.notModule && config.modules.includes(when.notModule)) return false;
  if (when.anyModule && !when.anyModule.some((m) => config.modules.includes(m))) return false;
  if (when.config && !isTruthyPath(config, when.config)) return false;
  return true;
}

/** Normalises line endings and blank lines, and guarantees one trailing newline. */
export function normalize(text: string): string {
  return `${text
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+/, "")
    .replace(/\s+$/, "")}\n`;
}

export function renderProject(
  config: ResolvedConfig,
  manifests: Map<string, Manifest>,
  version: string,
  modulesDir = MODULES_DIR,
): RenderedFile[] {
  const hb = createEnv(modulesDir);
  const files: RenderedFile[] = [];
  const owners = new Map<string, string>();

  for (const id of orderModules(config.modules, manifests)) {
    const manifest = manifests.get(id);
    if (!manifest) throw new Error(`Unknown module "${id}"`);

    for (const entry of manifest.files) {
      if (!whenMatches(entry.when, config)) continue;
      const owner = owners.get(entry.target);
      if (owner) {
        throw new Error(`Both "${owner}" and "${id}" generate ${entry.target}; a target can have one owner`);
      }
      owners.set(entry.target, id);

      const templatePath = path.resolve(manifest.dir, "templates", entry.template);
      if (!existsSync(templatePath)) {
        throw new Error(`Module "${id}" is missing template ${path.relative(modulesDir, templatePath)}`);
      }
      const source = readFileSync(templatePath, "utf8");
      const context = buildContext(config, manifests, version);

      let content: string;
      try {
        content =
          entry.engine === "none"
            ? source
            : hb.compile(source, { noEscape: true, strict: false })(context);
      } catch (error) {
        throw new Error(`Failed to render ${entry.target} (module "${id}"): ${(error as Error).message}`, {
          cause: error,
        });
      }
      content = normalize(content);

      const file: RenderedFile = {
        target: entry.target,
        class: entry.class,
        module: id,
        content,
        mode: entry.mode === "755" ? 0o755 : 0o644,
      };
      if (entry.class === "block") {
        file.blocks = parseBlocks(content);
        if (!file.blocks.length) {
          throw new Error(`${entry.target} is a block file but its template has no oaken blocks`);
        }
      }
      files.push(file);
    }
  }
  return files;
}
