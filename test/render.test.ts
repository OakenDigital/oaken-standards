import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path, { dirname, join, normalize as normalizePath } from "node:path";
import { describe, expect, it } from "vitest";
import { parse as parseYaml } from "yaml";
import { resolveConfig, validateConfig } from "../src/config.js";
import { renderProject } from "../src/render.js";
import { FIXTURES, manifests, renderFixture, TEST_VERSION } from "./helpers.js";

function slug(heading: string): string {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[`*_~]/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s/g, "-");
}

function withoutFences(markdown: string): string {
  return markdown.replace(/^```[\s\S]*?^```/gm, "");
}

function withoutCode(markdown: string): string {
  return withoutFences(markdown).replace(/`[^`\n]*`/g, "");
}

function anchors(markdown: string): Set<string> {
  const seen = new Map<string, number>();
  const out = new Set<string>();
  for (const match of withoutFences(markdown).matchAll(/^#{1,6}\s+(.+?)\s*#*$/gm)) {
    const base = slug(match[1] ?? "");
    const count = seen.get(base) ?? 0;
    out.add(count ? `${base}-${count}` : base);
    seen.set(base, count + 1);
  }
  return out;
}

function links(markdown: string): string[] {
  return [...withoutCode(markdown).matchAll(/\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((m) => m[1] ?? "");
}

describe.each(FIXTURES)("render %s", (name) => {
  const files = renderFixture(name);
  const byTarget = new Map(files.map((f) => [f.target, f]));

  it("matches golden output", async () => {
    for (const file of files) {
      await expect(file.content).toMatchFileSnapshot(`./__golden__/${name}/${file.target}`);
    }
    await expect(files.map((f) => `${f.class.padEnd(8)} ${f.mode.toString(8)} ${f.target}`).sort().join("\n") + "\n").toMatchFileSnapshot(
      `./__golden__/${name}.files.txt`,
    );
  });

  it("leaves no template leftovers", () => {
    for (const file of files) {
      const where = `${file.target} (${file.module})`;
      expect(file.content, where).not.toContain("[object Object]");
      if (/\.mdc?$/.test(file.target)) {
        expect(withoutCode(file.content), where).not.toMatch(/\bundefined\b|\{\{|\}\}/);
        expect(file.content, where).not.toMatch(/\n{3,}/);
      }
      expect(file.content.endsWith("\n"), where).toBe(true);
    }
  });

  it("keeps GitHub Actions expressions intact", () => {
    for (const file of files.filter((f) => f.target.startsWith(".github/workflows/"))) {
      expect(file.content, file.target).not.toMatch(/\$\\\{\{|(?<!\$)\{\{\s*secrets/);
    }
  });

  it("produces parseable scripts, JSON, and YAML", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "oaken-syntax-"));
    try {
      for (const file of files) {
        const abs = path.join(dir, file.target.replace(/\//g, "__"));
        writeFileSync(abs, file.content);
        if (file.target.endsWith(".sh")) execFileSync("bash", ["-n", abs]);
        if (file.target.endsWith(".mjs")) execFileSync(process.execPath, ["--check", abs]);
        if (file.target.endsWith(".json")) expect(() => JSON.parse(file.content), file.target).not.toThrow();
        if (/\.ya?ml$/.test(file.target)) {
          const doc = parseYaml(file.content, { prettyErrors: true });
          if (file.target.startsWith(".github/workflows/")) expect(doc, file.target).toHaveProperty("jobs");
          if (file.target === "project.yml") expect(doc, file.target).toHaveProperty("targets");
        }
        if (file.target.endsWith(".mdc")) expect(file.content, file.target).toMatch(/^---\n[\s\S]+?\n---\n/);
      }
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("only links to files and headings that exist", () => {
    const broken: string[] = [];
    for (const file of files.filter((f) => f.target.endsWith(".md") || f.target.endsWith(".mdc"))) {
      for (const link of links(file.content)) {
        if (/^(https?:|mailto:)/.test(link)) continue;
        const [path = "", anchor] = link.split("#");
        const target = path ? normalizePath(join(dirname(file.target), path)).replace(/\/$/, "") : file.target;
        const targetFile = byTarget.get(target);
        const isDir = !targetFile && files.some((f) => f.target.startsWith(`${target}/`));
        if (!targetFile && !isDir) {
          broken.push(`${file.target} → ${link} (no generated file ${target})`);
          continue;
        }
        if (anchor && targetFile && !anchors(targetFile.content).has(anchor)) {
          broken.push(`${file.target} → ${link} (no heading #${anchor} in ${target})`);
        }
      }
    }
    expect(broken).toEqual([]);
  });
});

describe("render specifics", () => {
  it("installs CLI tools that enabled modules declare, even if the config omits them", () => {
    const raw = {
      project: { name: "X" },
      github: { repo: "example-org/x" },
      linear: { team: "Example Team", teamKey: "EXM", project: "X" },
      modules: ["release-trunk", "stack-nextjs-supabase", "cloud-agents"],
    };
    const files = renderProject(resolveConfig(validateConfig(raw, manifests)), manifests, TEST_VERSION);
    expect(files.find((f) => f.target === "scripts/oaken/agent-setup.sh")?.content).toContain('CLI_TOOLS=("supabase" )');
  });

  it("lists each env variable once", () => {
    for (const name of FIXTURES) {
      const stack = renderFixture(name).find((f) => f.target === "docs/oaken/stack.md");
      const section = stack?.content.split("## Environment variables")[1]?.split("\n## ")[0] ?? "";
      const rows = [...section.matchAll(/^\| `([A-Z0-9_]+)` \|/gm)].map((m) => m[1]);
      if (stack) expect(rows.length, name).toBeGreaterThan(0);
      expect(rows.length, name).toBe(new Set(rows).size);
    }
  });

  it("only renders enabled modules", () => {
    const targets = renderFixture("minimal").map((f) => f.target);
    expect(targets).toContain("docs/oaken/release.md");
    expect(targets).not.toContain(".github/workflows/oaken-coverage.yml");
    expect(targets.some((t) => t.includes("design") || t.includes("e2e") || t.includes("stack"))).toBe(false);
  });

  it("points PRs at the integration branch when release-uat is on", () => {
    const rule = renderFixture("neon-uat").find((f) => f.target === ".cursor/rules/oaken-core.mdc");
    expect(rule?.content).toContain("gh pr create --base uat");
  });

  it("puts every agent doc on the MCP-first Linear order", () => {
    for (const name of FIXTURES) {
      for (const file of renderFixture(name).filter((f) => /^docs\/oaken\/agents\/[^/]+\.md$/.test(f.target))) {
        expect(file.content, `${name}: ${file.target}`).toMatch(/Linear MCP/);
        expect(file.content, `${name}: ${file.target}`).toMatch(/LINEAR_API_KEY/);
      }
    }
  });
});
