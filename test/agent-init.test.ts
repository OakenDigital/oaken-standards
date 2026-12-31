import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runCheck } from "../src/commands/check.js";
import { runInit } from "../src/commands/init.js";
import { runSetupMachine } from "../src/commands/setup-machine.js";
import { resolveConfig, schemeFor, validateConfig } from "../src/config.js";
import { detect, type Detected } from "../src/detect.js";
import { renderProject } from "../src/render.js";
import { checkAnswer, configFromAnswers, evaluate, type Answers } from "../src/questions.js";
import { manifests, renderFixture, TEST_VERSION } from "./helpers.js";

const nothingFound: Detected = {
  hasUatBranch: false,
  usesSentry: false,
  usesStatsig: false,
  usesPlaywright: false,
  hasXcodeProject: false,
};
const base = { found: nothingFound, manifests };

const webAnswers: Answers = {
  name: "Ledgerly",
  stack: "stack-nextjs-neon",
  release: "release-trunk",
  repo: "OakenDigital/ledgerly",
  linearTeam: "Oaken",
  linearTeamKey: "OAK",
  linearProject: "Ledgerly",
  linearProjectUrl: "",
  modules: ["cloud-agents"],
  productionUrl: "",
};

const iosAnswers: Answers = {
  name: "Trail Notes",
  stack: "stack-ios-swiftui",
  release: "release-uat",
  repo: "OakenDigital/trail-notes",
  linearTeam: "Oaken",
  linearTeamKey: "OAK",
  linearProject: "Trail Notes",
  linearProjectUrl: "",
  modules: ["sentry", "cloud-agents"],
  productionUrl: "",
  iosBundleId: "com.oakendigital.trailnotes",
  iosDeploymentTarget: "26.0",
  iosBackend: "supabase",
  iosTeamId: "",
};

describe("questions", () => {
  it("asks one group at a time, earliest first", () => {
    const first = evaluate({}, base);
    expect(first.group?.id).toBe("project");
    expect(first.group?.questions.map((q) => q.id)).toEqual(["name", "stack", "release"]);

    const second = evaluate({ name: "Ledgerly", stack: "stack-nextjs-neon", release: "release-trunk" }, base);
    expect(second.group?.id).toBe("tracking");
    expect(second.group?.questions.find((q) => q.id === "repo")?.default).toBe("OakenDigital/ledgerly");
  });

  it("only asks iOS settings for the iOS stack, with defaults from the name", () => {
    const web = evaluate({ ...webAnswers }, base);
    expect(web.group?.id).toBe("review");
    const early = Object.fromEntries(Object.entries(iosAnswers).filter(([k]) => !k.startsWith("ios") && k !== "productionUrl"));
    const ios = evaluate(early, base);
    expect(ios.group?.id).toBe("settings");
    const ids = ios.group!.questions.map((q) => q.id);
    expect(ids).toEqual(["productionUrl", "iosBundleId", "iosDeploymentTarget", "iosBackend", "iosTeamId"]);
    expect(ios.group!.questions.find((q) => q.id === "iosBundleId")?.default).toBe("com.oakendigital.trailnotes");
  });

  it("takes the repo owner and bundle ID prefix from the project, not from Oaken", () => {
    const project = { name: "MedTrack", stack: "stack-ios-swiftui", release: "release-trunk" };
    const tracking = evaluate(project, { ...base, found: { ...nothingFound, owner: "jsmith" } });
    expect(tracking.group?.questions.find((q) => q.id === "repo")?.default).toBe("jsmith/medtrack");
    expect(evaluate(project, base).group?.questions.find((q) => q.id === "repo")?.default).toBe("OakenDigital/medtrack");

    const settings = evaluate(
      { ...project, repo: "Small-Shop/medtrack", linearTeam: "T", linearTeamKey: "T", linearProject: "M", linearProjectUrl: "", modules: [] },
      base,
    );
    expect(settings.group?.questions.find((q) => q.id === "iosBundleId")?.default).toBe("com.smallshop.medtrack");
  });

  it("reaches the review step when every default is accepted", () => {
    for (const stack of ["stack-nextjs-supabase", "stack-ios-swiftui", "none"]) {
      const answers: Answers = { name: "MedTrack", stack, linearTeam: "Oaken", linearTeamKey: "OAK" };
      let result = evaluate(answers, base);
      while (result.group && result.group.id !== "review") {
        for (const q of result.group.questions) answers[q.id] = q.default ?? (q.kind === "multiselect" ? [] : "");
        expect(Object.keys(result.errors)).toEqual([]);
        const next = evaluate(answers, base);
        expect(next.group?.id, `${stack}: stuck at ${result.group.id}`).not.toBe(result.group.id);
        result = next;
      }
      expect(result.group?.id).toBe("review");
    }
  });

  it("hides modules that conflict with the stack", () => {
    const ios = evaluate({ name: "X", stack: "stack-ios-swiftui", release: "release-trunk", repo: "o/x", linearTeam: "T", linearTeamKey: "T", linearProject: "X", linearProjectUrl: "" }, base);
    const options = ios.group?.questions.find((q) => q.id === "modules")?.options?.map((o) => o.value) ?? [];
    expect(options).toContain("sentry");
    expect(options).not.toContain("e2e-lane");
    expect(options).not.toContain("postman");
  });

  it("normalizes labels, comma lists, and yes/no, and reports bad answers", () => {
    const result = evaluate({ ...webAnswers, stack: "Next.js + Neon", modules: "cloud-agents, sentry", linearTeamKey: "oak" }, base);
    expect(result.answers.stack).toBe("stack-nextjs-neon");
    expect(result.answers.modules).toEqual(["cloud-agents", "sentry"]);
    expect(result.errors.linearTeamKey).toMatch(/uppercase/);
    expect(result.group?.id).toBe("tracking");

    const confirm = evaluate(webAnswers, base).group!.questions[0]!;
    expect(confirm.id).toBe("confirm");
    expect(checkAnswer(confirm, "Yes")).toEqual({ value: "yes" });
    expect(checkAnswer(confirm, false)).toEqual({ value: "no" });
    expect(checkAnswer(confirm, "maybe")).toHaveProperty("error");
  });

  it("drops answers for questions that no longer apply and lists unknown keys", () => {
    const result = evaluate({ ...webAnswers, iosBundleId: "com.example.app", typo: 1 }, base);
    expect(result.answers).not.toHaveProperty("iosBundleId");
    expect(result.unknown).toEqual(["typo"]);
  });

  it("builds a valid config for web and iOS answers", () => {
    const web = configFromAnswers({ ...webAnswers, confirm: "yes" }, nothingFound);
    expect(() => validateConfig(web, manifests)).not.toThrow();
    expect(web.cloud).toEqual({ services: [], cliTools: ["gh"] });

    const ios = configFromAnswers({ ...iosAnswers, confirm: "yes" }, nothingFound);
    expect(() => validateConfig(ios, manifests)).not.toThrow();
    expect(ios.ios).toEqual({ bundleId: "com.oakendigital.trailnotes", deploymentTarget: "26.0", backend: "supabase" });
    expect(ios.modules).toEqual(["core", "release-uat", "stack-ios-swiftui", "sentry", "cloud-agents"]);
    expect(ios.commands).toBeUndefined();
  });
});

describe("schemeFor", () => {
  it("turns a product name into an Xcode target name", () => {
    expect(schemeFor("Trail Notes")).toBe("TrailNotes");
    expect(schemeFor("tiny-tool")).toBe("TinyTool");
    expect(schemeFor("1Password clone")).toBe("App1PasswordClone");
    expect(schemeFor("!!!")).toBe("App");
  });
});

let cwd: string;
let out: string[] = [];
const runAgent = async (answers?: Answers, extra: { dryRun?: boolean } = {}) => {
  out = [];
  const code = await runInit({ cwd, agent: true, answers: answers ? JSON.stringify(answers) : undefined, ...extra });
  return { code, payload: JSON.parse(out.join("")) as Record<string, unknown> };
};

beforeEach(() => {
  cwd = mkdtempSync(path.join(tmpdir(), "oaken-agent-"));
  out = [];
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(process.stdout, "write").mockImplementation((chunk) => {
    out.push(String(chunk));
    return true;
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  rmSync(cwd, { recursive: true, force: true });
});

describe("init --agent", () => {
  it("returns instructions and the first questions without writing anything", async () => {
    const { code, payload } = await runAgent();
    expect(code).toBe(0);
    expect(payload.status).toBe("needs-answers");
    expect(payload.step).toBe("Project");
    expect(String(payload.instructions)).toMatch(/Never answer one yourself/);
    expect(String(payload.next)).toContain("--answers");
    expect(String(payload.next)).toMatch(/^node .*dist[/\\]cli\.js init --answers/);
    expect(existsSync(path.join(cwd, "oaken.config.json"))).toBe(false);
  });

  it("previews at Review, writes on confirm, and then checks clean", async () => {
    const review = await runAgent(iosAnswers);
    expect(review.payload.step).toBe("Review");
    const preview = review.payload.preview as { settings: string[]; files: { create: string[] } };
    expect(preview.settings.join("\n")).toContain("com.oakendigital.trailnotes");
    expect(preview.files.create).toContain("project.yml");
    expect(existsSync(path.join(cwd, "project.yml"))).toBe(false);

    const done = await runAgent({ ...iosAnswers, confirm: "yes" });
    expect(done.code).toBe(0);
    expect(done.payload.status).toBe("done");
    expect(done.payload.written).toContain("scripts/oaken/ios.sh");
    expect((done.payload.nextSteps as string[]).join("\n")).toContain("ios.sh bootstrap");
    expect(readFileSync(path.join(cwd, ".cursor/environment.json"), "utf8")).toContain('"platform": "macos"');
    expect(runCheck({ cwd })).toBe(0);

    const again = await runAgent({ ...iosAnswers, confirm: "yes" });
    expect(again.code).toBe(1);
    expect(again.payload.status).toBe("error");
  });

  it("cancels without writing when the user says no", async () => {
    const { payload } = await runAgent({ ...webAnswers, confirm: "no" });
    expect(payload.status).toBe("cancelled");
    expect(existsSync(path.join(cwd, "oaken.config.json"))).toBe(false);
  });

  it("asks a new web project to scaffold the app first", async () => {
    const { payload } = await runAgent({ name: "Ledgerly", stack: "stack-nextjs-supabase", release: "release-uat" });
    const scaffold = payload.scaffoldFirst as { commands: string[] };
    expect(scaffold.commands[0]).toMatch(/create next-app/);
    expect(scaffold.commands).toContain("supabase init");

    writeFileSync(path.join(cwd, "package.json"), JSON.stringify({ name: "ledgerly", dependencies: { next: "16" } }));
    const after = await runAgent({ name: "Ledgerly", stack: "stack-nextjs-supabase", release: "release-uat" });
    expect(after.payload.scaffoldFirst).toBeUndefined();
  });

  it("reads answers from a file and reports bad JSON", async () => {
    const file = path.join(cwd, "..", `answers-${path.basename(cwd)}.json`);
    writeFileSync(file, JSON.stringify(webAnswers));
    out = [];
    expect(await runInit({ cwd, answers: file, dryRun: true })).toBe(0);
    expect(JSON.parse(out.join("")).status).toBe("dry-run");
    rmSync(file);

    out = [];
    expect(await runInit({ cwd, answers: "{not json" })).toBe(1);
    expect(JSON.parse(out.join("")).status).toBe("error");
  });
});

describe("owner detection", () => {
  it("uses the origin remote's owner, else OAKEN_GITHUB_OWNER", () => {
    vi.stubEnv("OAKEN_GITHUB_OWNER", "jsmith");
    expect(detect(cwd).owner).toBe("jsmith");
    execFileSync("git", ["init", "-q"], { cwd });
    execFileSync("git", ["remote", "add", "origin", "git@github.com:small-shop/app.git"], { cwd });
    expect(detect(cwd).owner).toBe("small-shop");
    vi.unstubAllEnvs();
  });
});

describe("iOS detection", () => {
  it("detects an XcodeGen project and Swift packages", () => {
    writeFileSync(path.join(cwd, "project.yml"), "packages:\n  Sentry:\n    url: https://github.com/getsentry/sentry-cocoa\n");
    const found = detect(cwd);
    expect(found.stack).toBe("stack-ios-swiftui");
    expect(found.usesSentry).toBe(true);
    expect(found.hasXcodeProject).toBe(false);
    expect(found.verify).toBeUndefined();
  });

  it("keeps an existing Xcode project instead of scaffolding XcodeGen", () => {
    mkdirSync(path.join(cwd, "Legacy.xcodeproj"));
    const found = detect(cwd);
    expect(found.hasXcodeProject).toBe(true);
    const settings = evaluate({ ...iosAnswers }, { found, manifests });
    expect(settings.group?.questions.map((q) => q.id)).toEqual(["iosScheme"]);
    const config = configFromAnswers({ ...iosAnswers, iosScheme: "Legacy", confirm: "yes" }, found);
    expect(config.ios).toMatchObject({ scheme: "Legacy", xcodegen: false });
    const files = renderProject(resolveConfig(validateConfig(config, manifests)), manifests, TEST_VERSION).map((f) => f.target);
    expect(files).toContain("scripts/oaken/ios.sh");
    expect(files).not.toContain("project.yml");
    expect(files).not.toContain("App/App.swift");
  });
});

describe("iOS rendering", () => {
  it("never puts a non-public variable into the app's build settings", () => {
    const files = renderFixture("ios");
    const secret = /LINEAR_API_KEY|SENTRY_AUTH_TOKEN|SUPABASE_SECRET_KEY/;
    for (const target of ["project.yml", "Config/Base.xcconfig", "Config/Local.example.xcconfig", "scripts/oaken/ios.sh"]) {
      expect(files.find((f) => f.target === target)?.content, target).not.toMatch(secret);
    }
  });

  it("uses iOS variables for Sentry and Statsig, and web ones otherwise", () => {
    const ios = renderFixture("ios").find((f) => f.target === "docs/oaken/cloud-agents.md")!.content;
    expect(ios).toContain("`SENTRY_DSN` | Public (ships in the app)");
    expect(ios).toContain("`STATSIG_CLIENT_KEY`");
    expect(ios).not.toContain("NEXT_PUBLIC_");
    const web = renderFixture("full").find((f) => f.target === "docs/oaken/cloud-agents.md")!.content;
    expect(web).toContain("NEXT_PUBLIC_SENTRY_DSN");
  });
});

describe("setup-machine --install-skill", () => {
  it("installs the agent skill for Cursor and Claude Code, then reports it current", () => {
    const home = cwd;
    runSetupMachine({ installSkill: true, home });
    const skill = readFileSync(path.join(home, ".cursor/skills/oaken-standards/SKILL.md"), "utf8");
    expect(skill).toMatch(/^---\nname: oaken-standards\n/);
    expect(readFileSync(path.join(home, ".claude/skills/oaken-standards/SKILL.md"), "utf8")).toBe(skill);
  });
});
