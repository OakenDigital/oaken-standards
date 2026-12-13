import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { renderFixture } from "./helpers.js";

const script = renderFixture("full").find((f) => f.target === "scripts/oaken/create-uat-release-branch.sh")!;

const env = {
  ...process.env,
  GIT_CONFIG_GLOBAL: "/dev/null",
  GIT_CONFIG_NOSYSTEM: "1",
  GIT_AUTHOR_NAME: "Test",
  GIT_AUTHOR_EMAIL: "test@example.com",
  GIT_COMMITTER_NAME: "Test",
  GIT_COMMITTER_EMAIL: "test@example.com",
};

let root: string;
let work: string;
const git = (...args: string[]) =>
  execFileSync("git", args, { cwd: work, env, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const write = (rel: string, text: string) => writeFileSync(path.join(work, rel), text);
const commit = (message: string) => {
  git("add", "-A");
  git("commit", "-qm", message);
};
const runScript = () =>
  spawnSync("bash", ["scripts/oaken/create-uat-release-branch.sh"], { cwd: work, env, encoding: "utf8" });

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "oaken-release-"));
  work = path.join(root, "work");
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", path.join(root, "origin.git")], { env });
  execFileSync("git", ["init", "-q", "-b", "main", work], { env });
  git("remote", "add", "origin", path.join(root, "origin.git"));
  mkdirSync(path.join(work, "scripts/oaken"), { recursive: true });
  write("scripts/oaken/create-uat-release-branch.sh", script.content);
  chmodSync(path.join(work, "scripts/oaken/create-uat-release-branch.sh"), 0o755);
  write("a.txt", "base\n");
  write("b.txt", "base\n");
  commit("base");
  git("push", "-q", "origin", "main");
  git("checkout", "-q", "-b", "uat");
  git("push", "-q", "origin", "uat");
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("create-uat-release-branch.sh", () => {
  it("exits cleanly when uat is already in main", () => {
    const result = runScript();
    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain("Nothing to promote");
    expect(git("branch", "--list", "release/*")).toBe("");
  });

  it("resolves content and delete/modify conflicts in favor of uat", () => {
    write("a.txt", "uat\n");
    rmSync(path.join(work, "b.txt"));
    commit("uat work");
    git("push", "-q", "origin", "uat");

    git("checkout", "-q", "main");
    write("a.txt", "main hotfix\n");
    write("b.txt", "main hotfix\n");
    commit("squash promote");
    git("push", "-q", "origin", "main");

    const result = runScript();
    expect(result.status, result.stderr + result.stdout).toBe(0);

    const branch = git("branch", "--list", "release/uat-into-main-*", "--format=%(refname:short)");
    expect(branch).toMatch(/^release\/uat-into-main-\d{14}$/);
    expect(git("show", `${branch}:a.txt`)).toBe("uat");
    expect(() => git("cat-file", "-e", `${branch}:b.txt`)).toThrow();
    expect(git("merge-base", "--is-ancestor", "origin/uat", branch)).toBe("");
    expect(git("merge-base", "--is-ancestor", "origin/main", branch)).toBe("");
    expect(git("worktree", "list").split("\n")).toHaveLength(1);
    expect(git("branch", "--show-current")).toBe("main");
    expect(existsSync(path.join(work, "b.txt"))).toBe(true);
  });
});
