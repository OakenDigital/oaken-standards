import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runCheck } from "../src/commands/check.js";
import { runInit } from "../src/commands/init.js";
import { runSync } from "../src/commands/sync.js";
import { readLock } from "../src/lock.js";

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}.json`, import.meta.url));
const ROOT = fileURLToPath(new URL("..", import.meta.url));

let cwd: string;
const file = (rel: string) => path.join(cwd, rel);
const read = (rel: string) => readFileSync(file(rel), "utf8");
const write = (rel: string, text: string) => writeFileSync(file(rel), text);
const setModules = (modules: string[]) => {
  const config = JSON.parse(read("oaken.config.json"));
  config.modules = modules;
  write("oaken.config.json", JSON.stringify(config, null, 2));
};

beforeEach(() => {
  cwd = mkdtempSync(path.join(tmpdir(), "oaken-test-"));
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(cwd, { recursive: true, force: true });
});

describe("init", () => {
  it("writes files, config, and lock, and then checks clean", async () => {
    expect(await runInit({ cwd, config: fixture("full") })).toBe(0);
    expect(existsSync(file("oaken.config.json"))).toBe(true);
    const lock = readLock(cwd);
    expect(lock?.files["AGENTS.md"]?.class).toBe("block");
    expect(lock?.files["docs/oaken/README.md"]?.class).toBe("managed");
    expect(lock?.files["docs/roadmap.md"]?.class).toBe("scaffold");
    expect(statSync(file("scripts/oaken/linear.mjs")).mode & 0o777).toBe(0o755);
    expect(runCheck({ cwd })).toBe(0);
    expect(runSync({ cwd })).toBe(0);
  });

  it("refuses to run twice", async () => {
    expect(await runInit({ cwd, config: fixture("minimal") })).toBe(0);
    expect(await runInit({ cwd, config: fixture("minimal") })).toBe(1);
  });

  it("writes .oaken-new copies next to existing files instead of overwriting them", async () => {
    write("AGENTS.md", "# Our own guide\n\nKeep this.\n");
    expect(await runInit({ cwd, config: fixture("minimal") })).toBe(0);
    expect(read("AGENTS.md")).toBe("# Our own guide\n\nKeep this.\n");
    expect(read("AGENTS.md.oaken-new")).toContain("BEGIN:oaken:hard-rules");
    expect(readLock(cwd)?.files["AGENTS.md"]).toBeUndefined();
    expect(runCheck({ cwd })).toBe(1);
  });

  it("adopts a file once its blocks are merged by hand", async () => {
    write("AGENTS.md", "# Our own guide\n\nKeep this.\n");
    await runInit({ cwd, config: fixture("minimal") });
    const blocks = read("AGENTS.md.oaken-new").match(/<!-- BEGIN:oaken:[\s\S]*<!-- END:oaken:[a-z-]+ -->/)?.[0];
    write("AGENTS.md", `# Our own guide\n\nKeep this.\n\n${blocks}\n`);
    rmSync(file("AGENTS.md.oaken-new"));
    expect(runCheck({ cwd })).toBe(1);
    expect(runSync({ cwd })).toBe(0);
    expect(readLock(cwd)?.files["AGENTS.md"]?.class).toBe("block");
    expect(read("AGENTS.md")).toContain("Keep this.");
    expect(runCheck({ cwd })).toBe(0);
  });
});

describe("sync after edits", () => {
  beforeEach(async () => {
    await runInit({ cwd, config: fixture("minimal") });
  });

  it("keeps project text outside blocks", () => {
    write("AGENTS.md", read("AGENTS.md").replace("- **P1** _TODO: e.g. tenancy rules, payment rules, domain constraints._", "- **P1** Invoices are immutable."));
    expect(runCheck({ cwd })).toBe(0);
    expect(runSync({ cwd })).toBe(0);
    expect(read("AGENTS.md")).toContain("Invoices are immutable.");
  });

  it("blocks sync when a managed file was edited, and --force restores it", () => {
    const original = read("docs/oaken/release.md");
    write("docs/oaken/release.md", `${original}\nlocal note\n`);
    expect(runCheck({ cwd })).toBe(1);
    expect(runSync({ cwd })).toBe(1);
    expect(read("docs/oaken/release.md")).toContain("local note");
    expect(runSync({ cwd, force: true })).toBe(0);
    expect(read("docs/oaken/release.md")).toBe(original);
  });

  it("blocks sync when a managed block was edited", () => {
    write("AGENTS.md", read("AGENTS.md").replace("**O1 Ticket first.**", "**O1 Tickets optional.**"));
    expect(runCheck({ cwd })).toBe(1);
    expect(runSync({ cwd })).toBe(1);
    expect(runSync({ cwd, force: true })).toBe(0);
    expect(read("AGENTS.md")).toContain("**O1 Ticket first.**");
  });

  it("rejects unbalanced markers", () => {
    write("AGENTS.md", read("AGENTS.md").replace("<!-- END:oaken:links -->", ""));
    expect(runSync({ cwd })).toBe(1);
    expect(runSync({ cwd, force: true })).toBe(1);
  });

  it("recreates deleted managed files but respects deleted scaffolds", () => {
    rmSync(file("docs/oaken/release.md"));
    rmSync(file("docs/roadmap.md"));
    expect(runCheck({ cwd })).toBe(1);
    expect(runSync({ cwd })).toBe(0);
    expect(existsSync(file("docs/oaken/release.md"))).toBe(true);
    expect(existsSync(file("docs/roadmap.md"))).toBe(false);
    expect(runCheck({ cwd })).toBe(0);
  });

  it("never touches an edited scaffold", () => {
    write("docs/roadmap.md", "# Ours\n");
    expect(runSync({ cwd })).toBe(0);
    expect(read("docs/roadmap.md")).toBe("# Ours\n");
  });
});

describe("changing modules", () => {
  it("adds and removes module files and blocks", async () => {
    await runInit({ cwd, config: fixture("neon-uat") });
    expect(read("AGENTS.md")).toContain("BEGIN:oaken:cloud");

    setModules(["core", "release-uat", "stack-nextjs-neon"]);
    expect(runSync({ cwd })).toBe(0);
    expect(existsSync(file("scripts/oaken/agent-setup.sh"))).toBe(false);
    expect(existsSync(file(".cursor/environment.json"))).toBe(true);
    expect(read("AGENTS.md")).not.toContain("BEGIN:oaken:cloud");
    expect(runCheck({ cwd })).toBe(0);

    setModules(["core", "release-trunk"]);
    expect(runSync({ cwd })).toBe(0);
    expect(existsSync(file(".github/workflows/oaken-enforce-uat-into-main.yml"))).toBe(false);
    expect(read("docs/oaken/release.md")).not.toMatch(/\buat\b/);
    expect(runCheck({ cwd })).toBe(0);
  });

  it("keeps a hand-edited file from a removed module and stops managing it", async () => {
    await runInit({ cwd, config: fixture("neon-uat") });
    write("docs/oaken/cloud-agents.md", "# mine\n");
    setModules(["core", "release-uat", "stack-nextjs-neon"]);
    expect(runSync({ cwd })).toBe(0);
    expect(read("docs/oaken/cloud-agents.md")).toBe("# mine\n");
    expect(readLock(cwd)?.files["docs/oaken/cloud-agents.md"]).toBeUndefined();
  });
});

describe("cli", () => {
  it("runs init, check, and linear-setup --prompt end to end", () => {
    const run = (...args: string[]) =>
      execFileSync(process.execPath, ["--import", "tsx", path.join(ROOT, "src/cli.ts"), ...args], {
        cwd: ROOT,
        encoding: "utf8",
        env: { ...process.env, LINEAR_API_KEY: "", NO_COLOR: "1" },
      });
    run("init", "--config", fixture("full"), "--cwd", cwd);
    expect(run("check", "--cwd", cwd)).toMatch(/files match/);
    const prompt = run("linear-setup", "--prompt", "--cwd", cwd);
    expect(prompt).toContain("Design Needed");
    expect(prompt).toContain("needs-e2e");
    expect(prompt).toMatch(/list_issue_statuses/);
  });
});
