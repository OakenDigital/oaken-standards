import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { IOS_STACK } from "./config.js";

export type StackId = "stack-nextjs-supabase" | "stack-nextjs-neon" | typeof IOS_STACK;

export interface Detected {
  name?: string;
  repo?: string;
  /** GitHub owner for new repos: the origin remote's owner, else `OAKEN_GITHUB_OWNER`. */
  owner?: string;
  hasUatBranch: boolean;
  stack?: StackId;
  /** Verify commands from `package.json` scripts; unset when there are none, so stack defaults apply. */
  verify?: string[];
  coverage?: { command: string; threshold: number };
  usesSentry: boolean;
  usesStatsig: boolean;
  usesPlaywright: boolean;
  /** An Xcode project or workspace with no XcodeGen spec: the project is maintained in Xcode. */
  hasXcodeProject: boolean;
}

function git(cwd: string, args: string[]): string | undefined {
  try {
    return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return undefined;
  }
}

export function parseGithubRemote(remote: string | undefined): string | undefined {
  if (!remote) return undefined;
  const match = /github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(remote);
  return match?.[1];
}

function readText(file: string): string {
  return existsSync(file) ? readFileSync(file, "utf8") : "";
}

function hasXcodeContainer(cwd: string): boolean {
  try {
    return readdirSync(cwd).some((entry) => entry.endsWith(".xcodeproj") || entry.endsWith(".xcworkspace"));
  } catch {
    return false;
  }
}

/** An Xcode project, an XcodeGen or Tuist spec, or a Swift package marks an iOS repo. */
function looksLikeIos(cwd: string): boolean {
  return (
    ["project.yml", "Project.swift", "Package.swift"].some((f) => existsSync(path.join(cwd, f))) ||
    hasXcodeContainer(cwd)
  );
}

export function detect(cwd: string): Detected {
  const pkgPath = path.join(cwd, "package.json");
  const pkg = existsSync(pkgPath)
    ? (JSON.parse(readFileSync(pkgPath, "utf8")) as {
        name?: string;
        scripts?: Record<string, string>;
        dependencies?: Record<string, string>;
        devDependencies?: Record<string, string>;
      })
    : {};
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const has = (name: string) => Object.keys(deps).some((d) => d === name || d.startsWith(`${name}/`));
  const scripts = pkg.scripts ?? {};

  const verify = ["lint", "typecheck", "test", "build"].filter((s) => scripts[s]).map((s) => `pnpm ${s}`);
  let stack: Detected["stack"];
  if (has("next")) {
    if (has("@supabase")) stack = "stack-nextjs-supabase";
    else if (has("@neondatabase")) stack = "stack-nextjs-neon";
  } else if (looksLikeIos(cwd)) {
    stack = IOS_STACK;
  }

  const swiftDeps = `${readText(path.join(cwd, "project.yml"))}\n${readText(path.join(cwd, "Package.swift"))}`;
  const remoteBranches = git(cwd, ["branch", "-a", "--format=%(refname:short)"]) ?? "";
  const repo = parseGithubRemote(git(cwd, ["remote", "get-url", "origin"]));
  return {
    name: pkg.name?.replace(/^@[^/]+\//, ""),
    repo,
    owner: repo?.split("/")[0] ?? (process.env.OAKEN_GITHUB_OWNER?.trim() || undefined),
    hasUatBranch: remoteBranches.split("\n").some((b) => b === "uat" || b === "origin/uat"),
    stack,
    verify: verify.length ? verify : undefined,
    coverage: scripts["test:coverage"] ? { command: "pnpm test:coverage", threshold: 80 } : undefined,
    usesSentry: has("@sentry") || /sentry-cocoa/i.test(swiftDeps),
    usesStatsig: has("@statsig") || has("statsig-js") || /statsig/i.test(swiftDeps),
    usesPlaywright: has("@playwright"),
    hasXcodeProject: stack === IOS_STACK && !existsSync(path.join(cwd, "project.yml")) && hasXcodeContainer(cwd),
  };
}
