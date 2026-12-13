import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ConfigError, resolveConfig, validateConfig } from "../src/config.js";
import { loadManifests } from "../src/manifest.js";

const manifests = loadManifests();
const fixture = (name: string) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), "utf8"));

function problems(raw: unknown): string[] {
  try {
    validateConfig(raw, manifests);
    return [];
  } catch (error) {
    if (error instanceof ConfigError) return error.problems;
    throw error;
  }
}

const base = {
  project: { name: "X" },
  github: { repo: "example-org/x" },
  linear: { team: "Example Team", teamKey: "EXM", project: "X" },
};

describe("validateConfig", () => {
  it("accepts every fixture", () => {
    for (const name of ["full", "minimal", "neon-uat"]) expect(problems(fixture(name))).toEqual([]);
  });

  it("adds core when missing", () => {
    expect(validateConfig({ ...base, modules: ["release-trunk"] }, manifests).modules).toEqual(["core", "release-trunk"]);
  });

  it("requires exactly one release module", () => {
    expect(problems({ ...base, modules: ["core"] }).join()).toMatch(/exactly one release module/);
    expect(problems({ ...base, modules: ["release-uat", "release-trunk"] }).join()).toMatch(/exactly one release module/);
  });

  it("allows at most one stack", () => {
    expect(problems({ ...base, modules: ["release-trunk", "stack-nextjs-supabase", "stack-nextjs-neon"] }).join()).toMatch(
      /at most one stack/,
    );
  });

  it("reports unknown modules and missing module config", () => {
    const found = problems({ ...base, modules: ["release-trunk", "nope", "design-lane", "postman"] });
    expect(found.join("\n")).toMatch(/unknown module "nope"/);
    expect(found).toContain('figma.fileUrl: required by module "design-lane"');
    expect(found).toContain('postman.workspaceId: required by module "postman"');
  });

  it("rejects same integration and production branch", () => {
    expect(
      problems({ ...base, modules: ["release-uat"], branches: { integration: "main", production: "main" } }).join(),
    ).toMatch(/must be different/);
  });

  it("rejects unknown keys and bad shapes", () => {
    expect(problems({ ...base, modules: ["release-trunk"], extra: true }).join()).toMatch(/extra|Unrecognized/i);
    expect(problems({ ...base, github: { repo: "no-slash" }, modules: ["release-trunk"] }).join()).toMatch(/Owner\/repo/);
  });
});

describe("resolveConfig", () => {
  it("uses uat as the base branch for release-uat", () => {
    const resolved = resolveConfig(validateConfig({ ...base, modules: ["release-uat"] }, manifests));
    expect(resolved.branches).toEqual({ production: "main", integration: "uat", base: "uat" });
  });

  it("uses production as the base branch for trunk", () => {
    const resolved = resolveConfig(validateConfig({ ...base, modules: ["release-trunk"] }, manifests));
    expect(resolved.branches.base).toBe("main");
    expect(resolved.branches.integration).toBeUndefined();
  });

  it("requires the Linear team; no organization defaults are built in", () => {
    const found = problems({ ...base, linear: { project: "X" }, modules: ["release-trunk"] }).join("\n");
    expect(found).toMatch(/linear\.team/);
    expect(found).toMatch(/linear\.teamKey/);
  });

  it("fills defaults", () => {
    const resolved = resolveConfig(validateConfig({ ...base, modules: ["release-trunk"] }, manifests));
    expect(resolved.linear.teamKey).toBe("EXM");
    expect(resolved.project.internalName).toBe("X");
    expect(resolved.commands.verify).toEqual(["pnpm lint", "pnpm typecheck", "pnpm test", "pnpm build"]);
  });
});
