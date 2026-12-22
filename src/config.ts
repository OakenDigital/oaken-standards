import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import type { Manifest } from "./manifest.js";
import { CONFIG_FILE } from "./paths.js";

const url = z.string().url();

export const ConfigSchema = z
  .object({
    $schema: z.string().optional(),
    project: z
      .object({
        name: z.string().min(1),
        internalName: z.string().min(1).optional(),
        tagline: z.string().optional(),
        focus: z.string().optional(),
      })
      .strict(),
    github: z.object({ repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/, "expected Owner/repo") }).strict(),
    linear: z
      .object({
        team: z.string().min(1),
        teamKey: z.string().regex(/^[A-Z][A-Z0-9]*$/, "expected an uppercase key like ENG"),
        project: z.string().min(1),
        projectUrl: url.optional(),
      })
      .strict(),
    modules: z.array(z.string()).min(1),
    branches: z
      .object({ production: z.string().min(1).optional(), integration: z.string().min(1).optional() })
      .strict()
      .optional(),
    domains: z
      .object({ production: url.optional(), uat: url.optional(), local: url.optional() })
      .strict()
      .optional(),
    commands: z
      .object({
        install: z.string().min(1).optional(),
        dev: z.string().min(1).optional(),
        verify: z.array(z.string().min(1)).optional(),
        coverage: z
          .object({ command: z.string().min(1), threshold: z.number().min(0).max(100) })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    figma: z.object({ fileUrl: url, fileName: z.string().optional() }).strict().optional(),
    postman: z
      .object({ workspace: z.string().min(1), workspaceId: z.string().min(1), collection: z.string().min(1) })
      .strict()
      .optional(),
    supabase: z
      .object({
        localUrl: url.optional(),
        projects: z
          .object({ uat: z.string().optional(), production: z.string().optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    ios: z
      .object({
        bundleId: z
          .string()
          .regex(/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/, "expected a reverse-DNS bundle ID like com.oakendigital.app"),
        scheme: z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/, "letters, digits, and _ only; start with a letter").optional(),
        deploymentTarget: z.string().regex(/^\d+\.\d+$/, "expected an iOS version like 26.0").optional(),
        teamId: z.string().regex(/^[A-Z0-9]{10}$/, "expected the 10-character Apple Developer Team ID").optional(),
        backend: z.enum(["supabase"]).optional(),
        /** false for an existing hand-maintained Xcode project; Oaken then skips the XcodeGen scaffolds. */
        xcodegen: z.boolean().optional(),
      })
      .strict()
      .optional(),
    cloud: z
      .object({
        nodeVersion: z.string().optional(),
        services: z.array(z.enum(["docker", "supabase"])).optional(),
        cliTools: z.array(z.enum(["supabase", "gh", "vercel"])).optional(),
      })
      .strict()
      .optional(),
    schedules: z
      .object({
        pm: z.string().optional(),
        ui: z.string().optional(),
        dev: z.string().optional(),
        testEngineer: z.string().optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

export type OakenConfig = z.infer<typeof ConfigSchema>;

/** Config with every default applied. This is what templates see. */
export interface ResolvedConfig {
  project: { name: string; internalName: string; tagline?: string; focus?: string };
  github: { repo: string; url: string; owner: string; name: string };
  linear: { team: string; teamKey: string; project: string; projectUrl?: string };
  modules: string[];
  /** `ios` when the iOS stack module is on; otherwise `web`. */
  platform: Platform;
  branches: { production: string; integration?: string; base: string };
  /** `local` is unset for iOS projects, which have no local web server. */
  domains: { production?: string; uat?: string; local?: string };
  commands: {
    install: string;
    dev: string;
    verify: string[];
    coverage?: { command: string; threshold: number };
  };
  figma?: { fileUrl: string; fileName: string };
  postman?: { workspace: string; workspaceId: string; collection: string };
  supabase: { localUrl: string; projects: { uat?: string; production?: string } };
  ios?: {
    bundleId: string;
    scheme: string;
    deploymentTarget: string;
    teamId?: string;
    backend?: "supabase";
    xcodegen: boolean;
  };
  cloud: { nodeVersion: string; services: string[]; cliTools: string[] };
  schedules: { pm: string; ui: string; dev: string; testEngineer: string };
}

export type Platform = "web" | "ios";

export const IOS_STACK = "stack-ios-swiftui";
export const DEFAULT_VERIFY = ["pnpm lint", "pnpm typecheck", "pnpm test", "pnpm build"];
export const IOS_DEFAULT_DEPLOYMENT_TARGET = "26.0";

const PLATFORM_COMMANDS: Record<Platform, { install: string; dev: string; verify: string[] }> = {
  web: { install: "pnpm install", dev: "pnpm dev", verify: DEFAULT_VERIFY },
  ios: {
    install: "scripts/oaken/ios.sh bootstrap",
    dev: "scripts/oaken/ios.sh run",
    verify: ["scripts/oaken/ios.sh lint", "scripts/oaken/ios.sh test"],
  },
};

export function platformOf(modules: string[]): Platform {
  return modules.includes(IOS_STACK) ? "ios" : "web";
}

/** Xcode scheme and target name derived from the product name: "Tiny Tool" → "TinyTool". */
export function schemeFor(name: string): string {
  const words = name.match(/[A-Za-z0-9]+/g) ?? [];
  const joined = words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join("");
  if (!joined) return "App";
  return /^[0-9]/.test(joined) ? `App${joined}` : joined;
}

export function resolveConfig(config: OakenConfig): ResolvedConfig {
  const modules = config.modules.includes("core") ? config.modules : ["core", ...config.modules];
  const platform = platformOf(modules);
  const integration =
    config.branches?.integration ?? (modules.includes("release-uat") ? "uat" : undefined);
  const production = config.branches?.production ?? "main";
  const [owner = "", name = ""] = config.github.repo.split("/");
  const defaults = PLATFORM_COMMANDS[platform];

  return {
    project: { ...config.project, internalName: config.project.internalName ?? config.project.name },
    github: { repo: config.github.repo, url: `https://github.com/${config.github.repo}`, owner, name },
    linear: {
      team: config.linear.team,
      teamKey: config.linear.teamKey,
      project: config.linear.project,
      projectUrl: config.linear.projectUrl,
    },
    modules,
    platform,
    branches: { production, integration, base: integration ?? production },
    domains: {
      ...config.domains,
      local: config.domains?.local ?? (platform === "web" ? "http://127.0.0.1:3000" : undefined),
    },
    commands: {
      install: config.commands?.install ?? defaults.install,
      dev: config.commands?.dev ?? defaults.dev,
      verify: config.commands?.verify ?? defaults.verify,
      coverage: config.commands?.coverage,
    },
    ios: config.ios
      ? {
          ...config.ios,
          scheme: config.ios.scheme ?? schemeFor(config.project.name),
          deploymentTarget: config.ios.deploymentTarget ?? IOS_DEFAULT_DEPLOYMENT_TARGET,
          xcodegen: config.ios.xcodegen ?? true,
        }
      : undefined,
    figma: config.figma
      ? { fileUrl: config.figma.fileUrl, fileName: config.figma.fileName ?? config.project.name }
      : undefined,
    postman: config.postman,
    supabase: {
      localUrl: config.supabase?.localUrl ?? "http://127.0.0.1:54321",
      projects: config.supabase?.projects ?? {},
    },
    cloud: {
      nodeVersion: config.cloud?.nodeVersion ?? "22",
      services: config.cloud?.services ?? [],
      cliTools: config.cloud?.cliTools ?? [],
    },
    schedules: {
      pm: config.schedules?.pm ?? "0 13 * * 1-5",
      ui: config.schedules?.ui ?? "0 15 * * 1-5",
      dev: config.schedules?.dev ?? "0 */12 * * *",
      testEngineer: config.schedules?.testEngineer ?? "0 17 * * 1-5",
    },
  };
}

export class ConfigError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid ${CONFIG_FILE}:\n${problems.map((p) => `  - ${p}`).join("\n")}`);
  }
}

function getPath(obj: unknown, dotted: string): unknown {
  return dotted.split(".").reduce<unknown>((cur, key) => {
    if (cur && typeof cur === "object") return (cur as Record<string, unknown>)[key];
    return undefined;
  }, obj);
}

export function isTruthyPath(obj: unknown, dotted: string): boolean {
  const value = getPath(obj, dotted);
  if (Array.isArray(value)) return value.length > 0;
  return Boolean(value);
}

/** Parses raw JSON and checks cross-field and module rules. Throws ConfigError. */
export function validateConfig(raw: unknown, manifests: Map<string, Manifest>): OakenConfig {
  const parsed = ConfigSchema.safeParse(raw);
  if (!parsed.success) {
    throw new ConfigError(
      parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`),
    );
  }
  const config = parsed.data;
  const problems: string[] = [];
  const modules = config.modules.includes("core") ? config.modules : ["core", ...config.modules];

  const seen = new Set<string>();
  for (const id of modules) {
    if (seen.has(id)) problems.push(`modules: "${id}" is listed twice`);
    seen.add(id);
    if (!manifests.has(id)) {
      problems.push(`modules: unknown module "${id}". Known: ${[...manifests.keys()].join(", ")}`);
    }
  }

  const byGroup = new Map<string, string[]>();
  for (const id of modules) {
    const group = manifests.get(id)?.group;
    if (group) byGroup.set(group, [...(byGroup.get(group) ?? []), id]);
  }
  const release = byGroup.get("release") ?? [];
  if (release.length !== 1) {
    problems.push(
      `modules: pick exactly one release module (release-uat or release-trunk); found ${release.length ? release.join(", ") : "none"}`,
    );
  }
  const stacks = byGroup.get("stack") ?? [];
  if (stacks.length > 1) problems.push(`modules: pick at most one stack module; found ${stacks.join(", ")}`);

  for (const id of modules) {
    const manifest = manifests.get(id);
    if (!manifest) continue;
    for (const req of manifest.requires ?? []) {
      if (!modules.includes(req)) problems.push(`modules: "${id}" requires "${req}"`);
    }
    for (const conflict of manifest.conflicts ?? []) {
      if (modules.includes(conflict)) problems.push(`modules: "${id}" cannot be used with "${conflict}"`);
    }
    for (const key of manifest.requiresConfig ?? []) {
      if (!isTruthyPath(config, key)) problems.push(`${key}: required by module "${id}"`);
    }
  }

  if (modules.includes("release-uat")) {
    const integration = config.branches?.integration ?? "uat";
    if (integration === (config.branches?.production ?? "main")) {
      problems.push("branches: integration and production must be different branches for release-uat");
    }
  }

  if (problems.length) throw new ConfigError(problems);
  return { ...config, modules };
}

export function configPath(cwd: string): string {
  return path.join(cwd, CONFIG_FILE);
}

export function readConfigFile(cwd: string): unknown {
  const file = configPath(cwd);
  if (!existsSync(file)) {
    throw new Error(`No ${CONFIG_FILE} in ${cwd}. Run \`oaken init\` first.`);
  }
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error(`${CONFIG_FILE} is not valid JSON: ${(error as Error).message}`, { cause: error });
  }
}

export function writeConfigFile(cwd: string, config: OakenConfig): void {
  writeFileSync(configPath(cwd), `${JSON.stringify(config, null, 2)}\n`);
}
