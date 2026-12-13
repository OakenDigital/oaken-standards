import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { DEFAULT_VERIFY } from "./config.js";

export interface Detected {
  name?: string;
  repo?: string;
  hasUatBranch: boolean;
  stack?: "stack-nextjs-supabase" | "stack-nextjs-neon";
  verify: string[];
  coverage?: { command: string; threshold: number };
  usesSentry: boolean;
  usesStatsig: boolean;
  usesPlaywright: boolean;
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
  }

  const remoteBranches = git(cwd, ["branch", "-a", "--format=%(refname:short)"]) ?? "";
  return {
    name: pkg.name?.replace(/^@[^/]+\//, ""),
    repo: parseGithubRemote(git(cwd, ["remote", "get-url", "origin"])),
    hasUatBranch: remoteBranches.split("\n").some((b) => b === "uat" || b === "origin/uat"),
    stack,
    verify: verify.length ? verify : DEFAULT_VERIFY,
    coverage: scripts["test:coverage"] ? { command: "pnpm test:coverage", threshold: 80 } : undefined,
    usesSentry: has("@sentry"),
    usesStatsig: has("@statsig") || has("statsig-js"),
    usesPlaywright: has("@playwright"),
  };
}
