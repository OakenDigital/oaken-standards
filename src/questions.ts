import { IOS_DEFAULT_DEPLOYMENT_TARGET, IOS_STACK, type OakenConfig, schemeFor } from "./config.js";
import type { Detected } from "./detect.js";
import type { Manifest } from "./manifest.js";

/**
 * The `oaken init` questions as data. The terminal prompts (`init`) and the agent protocol
 * (`init --agent`) both walk this list, so the two flows always ask the same things.
 */

export type AnswerValue = string | string[];
export type Answers = Record<string, AnswerValue>;
export type QuestionKind = "text" | "select" | "multiselect" | "confirm";

export interface QuestionOption {
  value: string;
  label: string;
  hint?: string;
}

/** What a terminal or an agent harness shows. Plain data, so it serializes to JSON as is. */
export interface Question {
  id: string;
  kind: QuestionKind;
  message: string;
  hint?: string;
  required: boolean;
  options?: QuestionOption[];
  default?: AnswerValue;
  placeholder?: string;
}

export interface QuestionContext {
  found: Detected;
  manifests: Map<string, Manifest>;
  /** Answers so far, in question order. */
  answers: Answers;
  /** `--dry-run` skips the final confirmation. */
  dryRun?: boolean;
}

export const GROUPS = [
  { id: "project", title: "Project" },
  { id: "tracking", title: "GitHub and Linear" },
  { id: "modules", title: "Modules" },
  { id: "settings", title: "Module settings" },
  { id: "review", title: "Review" },
] as const;

export type GroupId = (typeof GROUPS)[number]["id"];

type Dynamic<T> = T | ((ctx: QuestionContext) => T);

interface QuestionSpec {
  id: string;
  /** A spec may only depend on answers from earlier groups, so one group can be asked at once. */
  group: GroupId;
  kind: QuestionKind;
  message: Dynamic<string>;
  hint?: Dynamic<string | undefined>;
  placeholder?: string;
  /** Text: must be non-empty. Multiselect: at least one choice. Select and confirm are always required. */
  required?: boolean;
  when?: (ctx: QuestionContext) => boolean;
  options?: (ctx: QuestionContext) => QuestionOption[];
  default?: (ctx: QuestionContext) => AnswerValue | undefined;
  /** Text only; runs on the trimmed value. Return an error message, or undefined when valid. */
  validate?: (value: string) => string | undefined;
}

const str = (ctx: QuestionContext, id: string): string => {
  const value = ctx.answers[id];
  return typeof value === "string" ? value : "";
};
const list = (ctx: QuestionContext, id: string): string[] => {
  const value = ctx.answers[id];
  return Array.isArray(value) ? value : [];
};
const isIos = (ctx: QuestionContext) => str(ctx, "stack") === IOS_STACK;
const hasModule = (id: string) => (ctx: QuestionContext) => list(ctx, "modules").includes(id);

function optionalUrl(value: string): string | undefined {
  if (!value) return undefined;
  try {
    new URL(value);
    return undefined;
  } catch {
    return "Enter a full URL, or leave blank";
  }
}

const requiredUrl = (value: string) => optionalUrl(value);

/** Owner for a new repo when the project has no GitHub remote and `OAKEN_GITHUB_OWNER` is unset. */
const DEFAULT_GITHUB_OWNER = "OakenDigital";

const kebab = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Optional modules that can be used with the chosen stack. */
function moduleOptions(ctx: QuestionContext): QuestionOption[] {
  const stack = ctx.manifests.get(str(ctx, "stack"));
  return [...ctx.manifests.values()]
    .filter((m) => !m.group && m.id !== "core")
    .filter((m) => !stack || (!stack.conflicts?.includes(m.id) && !m.conflicts?.includes(stack.id)))
    .map((m) => ({ value: m.id, label: m.title, hint: m.description }));
}

const QUESTIONS: QuestionSpec[] = [
  {
    id: "name",
    group: "project",
    kind: "text",
    message: "Product name (what users see)",
    required: true,
    default: (ctx) => ctx.found.name,
  },
  {
    id: "stack",
    group: "project",
    kind: "select",
    message: "Stack",
    options: () => [
      { value: "stack-nextjs-supabase", label: "Next.js + Supabase", hint: "Oaken default for web apps" },
      { value: "stack-nextjs-neon", label: "Next.js + Neon", hint: "SQLite locally, Neon Postgres in UAT and production" },
      { value: IOS_STACK, label: "iOS app (SwiftUI)", hint: "Swift 6, SwiftUI, XcodeGen, Swift Testing, TestFlight" },
      {
        value: "none",
        label: "Other (Node, Cloudflare Workers, anything else)",
        hint: "Process, release, and agent standards without a stack module; describe the stack in AGENTS.md",
      },
    ],
    default: (ctx) => ctx.found.stack ?? "stack-nextjs-supabase",
  },
  {
    id: "release",
    group: "project",
    kind: "select",
    message: "Release flow",
    options: () => [
      { value: "release-uat", label: "feature → uat → main", hint: "Recommended. Humans promote uat to production" },
      { value: "release-trunk", label: "feature → main", hint: "Prototypes and small tools" },
    ],
    default: () => "release-uat",
  },
  {
    id: "repo",
    group: "tracking",
    kind: "text",
    message: "GitHub repo (Owner/repo)",
    required: true,
    default: (ctx) => ctx.found.repo ?? `${ctx.found.owner ?? DEFAULT_GITHUB_OWNER}/${kebab(str(ctx, "name"))}`,
    validate: (v) => (/^[\w.-]+\/[\w.-]+$/.test(v) ? undefined : "Use Owner/repo"),
  },
  { id: "linearTeam", group: "tracking", kind: "text", message: "Linear team name", required: true },
  {
    id: "linearTeamKey",
    group: "tracking",
    kind: "text",
    message: "Linear team key",
    hint: "The prefix of issue IDs, e.g. ENG in ENG-123",
    required: true,
    validate: (v) => (/^[A-Z][A-Z0-9]*$/.test(v) ? undefined : "Use the uppercase team key, e.g. ENG"),
  },
  {
    id: "linearProject",
    group: "tracking",
    kind: "text",
    message: "Linear project name",
    required: true,
    default: (ctx) => str(ctx, "name"),
  },
  {
    id: "linearProjectUrl",
    group: "tracking",
    kind: "text",
    message: "Linear project URL (optional)",
    placeholder: "https://linear.app/<workspace>/project/...",
    validate: optionalUrl,
  },
  {
    id: "modules",
    group: "modules",
    kind: "multiselect",
    message: "Modules",
    hint: "Pick any number; none is fine",
    options: moduleOptions,
    default: (ctx) => {
      // Not design-lane: it needs a Figma file, which a new project often doesn't have yet.
      const wanted = ["e2e-lane", "cloud-agents"];
      if (ctx.found.usesSentry) wanted.push("sentry");
      if (ctx.found.usesStatsig) wanted.push("statsig");
      const allowed = new Set(moduleOptions(ctx).map((o) => o.value));
      return wanted.filter((id) => allowed.has(id));
    },
  },
  {
    id: "productionUrl",
    group: "settings",
    kind: "text",
    message: (ctx) => (isIos(ctx) ? "App Store or marketing site URL (optional)" : "Production URL (optional)"),
    placeholder: "https://example.com",
    validate: optionalUrl,
  },
  {
    id: "figmaUrl",
    group: "settings",
    kind: "text",
    message: "Figma file URL",
    hint: "Required by the design lane",
    placeholder: "https://www.figma.com/design/...",
    required: true,
    when: hasModule("design-lane"),
    validate: requiredUrl,
  },
  {
    id: "postmanWorkspace",
    group: "settings",
    kind: "text",
    message: "Postman workspace name",
    required: true,
    when: hasModule("postman"),
    default: (ctx) => str(ctx, "name"),
  },
  {
    id: "postmanWorkspaceId",
    group: "settings",
    kind: "text",
    message: "Postman workspace ID",
    required: true,
    when: hasModule("postman"),
  },
  {
    id: "postmanCollection",
    group: "settings",
    kind: "text",
    message: "Postman collection name",
    required: true,
    when: hasModule("postman"),
    default: (ctx) => `${str(ctx, "name")} API`,
  },
  {
    id: "iosBundleId",
    group: "settings",
    kind: "text",
    message: "iOS bundle ID",
    hint: "Reverse DNS; cannot change after the first App Store upload",
    required: true,
    when: isIos,
    default: (ctx) => {
      const owner = (str(ctx, "repo").split("/")[0] || ctx.found.owner || DEFAULT_GITHUB_OWNER).toLowerCase().replace(/[^a-z0-9]/g, "");
      return `com.${owner || "example"}.${str(ctx, "name").toLowerCase().replace(/[^a-z0-9]/g, "") || "app"}`;
    },
    validate: (v) => (/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(v) ? undefined : "Use a reverse-DNS ID like com.example.app"),
  },
  {
    id: "iosDeploymentTarget",
    group: "settings",
    kind: "text",
    message: "Minimum iOS version",
    required: true,
    when: isIos,
    default: () => IOS_DEFAULT_DEPLOYMENT_TARGET,
    validate: (v) => (/^\d+\.\d+$/.test(v) ? undefined : "Use a version like 26.0"),
  },
  {
    id: "iosBackend",
    group: "settings",
    kind: "select",
    message: "App backend",
    when: isIos,
    options: () => [
      { value: "supabase", label: "Supabase", hint: "Oaken default; supabase-swift with the publishable key" },
      { value: "none", label: "None / other", hint: "Describe the backend in AGENTS.md" },
    ],
    default: () => "supabase",
  },
  {
    id: "iosScheme",
    group: "settings",
    kind: "text",
    message: "Xcode scheme to build and test",
    hint: "This repo already has an Xcode project, so Oaken uses it instead of generating one",
    required: true,
    when: (ctx) => isIos(ctx) && ctx.found.hasXcodeProject,
    default: (ctx) => schemeFor(str(ctx, "name")),
    validate: (v) => (/^[A-Za-z][A-Za-z0-9_]*$/.test(v) ? undefined : "Letters, digits and _ only; start with a letter"),
  },
  {
    id: "iosTeamId",
    group: "settings",
    kind: "text",
    message: "Apple Developer Team ID (optional)",
    hint: "10 characters, from developer.apple.com → Membership. Not a secret",
    when: isIos,
    validate: (v) => (!v || /^[A-Z0-9]{10}$/.test(v) ? undefined : "Use the 10-character Team ID, or leave blank"),
  },
  {
    id: "confirm",
    group: "review",
    kind: "confirm",
    message: "Write Oaken Standards into this repo?",
    when: (ctx) => !ctx.dryRun,
  },
];

const CONFIRM_OPTIONS: QuestionOption[] = [
  { value: "yes", label: "Yes, write the files" },
  { value: "no", label: "No, cancel" },
];

export function groupTitle(id: GroupId): string {
  return GROUPS.find((g) => g.id === id)!.title;
}

export function materialize(spec: QuestionSpec, ctx: QuestionContext): Question {
  const resolve = <T>(value: Dynamic<T> | undefined) =>
    typeof value === "function" ? (value as (c: QuestionContext) => T)(ctx) : value;
  const options = spec.kind === "confirm" ? CONFIRM_OPTIONS : spec.options?.(ctx);
  const fallback = spec.default?.(ctx);
  const question: Question = {
    id: spec.id,
    kind: spec.kind,
    message: resolve(spec.message)!,
    required: spec.kind === "select" || spec.kind === "confirm" ? true : Boolean(spec.required),
  };
  const hint = resolve(spec.hint);
  if (hint) question.hint = hint;
  if (options) question.options = options;
  if (fallback !== undefined && fallback !== "") question.default = fallback;
  if (spec.placeholder) question.placeholder = spec.placeholder;
  return question;
}

function matchOption(options: QuestionOption[], raw: string): string | undefined {
  const needle = raw.trim().toLowerCase();
  return options.find((o) => o.value.toLowerCase() === needle || o.label.toLowerCase() === needle)?.value;
}

const choices = (options: QuestionOption[]) => options.map((o) => `"${o.value}"`).join(", ");

/** Checks and normalizes one answer. Accepts option labels as well as values. */
export function checkAnswer(question: Question, raw: unknown): { value: AnswerValue } | { error: string } {
  const spec = QUESTIONS.find((q) => q.id === question.id);
  switch (question.kind) {
    case "text": {
      if (typeof raw !== "string" && typeof raw !== "number") return { error: "Expected text" };
      const value = String(raw).trim();
      if (!value && question.required) return { error: `${question.message} is required` };
      const problem = spec?.validate?.(value);
      return problem ? { error: problem } : { value };
    }
    case "select": {
      const value = typeof raw === "string" ? matchOption(question.options ?? [], raw) : undefined;
      return value ? { value } : { error: `Pick one of ${choices(question.options ?? [])}` };
    }
    case "multiselect": {
      const items = Array.isArray(raw)
        ? raw
        : typeof raw === "string"
          ? raw.split(",").filter((s) => s.trim())
          : undefined;
      if (!items || items.some((i) => typeof i !== "string")) return { error: "Expected a list of option values" };
      const values: string[] = [];
      for (const item of items as string[]) {
        const value = matchOption(question.options ?? [], item);
        if (!value) return { error: `Unknown option "${item}". Choose from ${choices(question.options ?? [])}` };
        if (!values.includes(value)) values.push(value);
      }
      if (question.required && !values.length) return { error: "Pick at least one" };
      return { value: values };
    }
    case "confirm": {
      if (raw === true) return { value: "yes" };
      if (raw === false) return { value: "no" };
      if (typeof raw === "string" && /^(y|yes|true)$/i.test(raw.trim())) return { value: "yes" };
      if (typeof raw === "string" && /^(n|no|false)$/i.test(raw.trim())) return { value: "no" };
      return { error: 'Answer "yes" or "no"' };
    }
  }
}

export interface Evaluation {
  /** Valid answers, normalized, for every question that applies. */
  answers: Answers;
  /** Problems with answers that were given, by question id. */
  errors: Record<string, string>;
  /** The earliest group that still needs answers, or undefined when every question is answered. */
  group?: { id: GroupId; title: string; questions: Question[] };
  /** Keys that match no question. */
  unknown: string[];
}

/**
 * Walks the questions in order against `raw` answers. Questions that don't apply (their `when`
 * is false) are skipped and any answer given for them is dropped.
 */
export function evaluate(raw: Record<string, unknown>, base: Omit<QuestionContext, "answers">): Evaluation {
  const answers: Answers = {};
  const errors: Record<string, string> = {};
  const pending: { spec: QuestionSpec; question: Question }[] = [];

  for (const spec of QUESTIONS) {
    const ctx = { ...base, answers };
    if (spec.when && !spec.when(ctx)) continue;
    const question = materialize(spec, ctx);
    if (!(spec.id in raw)) {
      pending.push({ spec, question });
      continue;
    }
    const result = checkAnswer(question, raw[spec.id]);
    if ("error" in result) {
      errors[spec.id] = result.error;
      pending.push({ spec, question });
    } else {
      answers[spec.id] = result.value;
    }
  }

  const ids = new Set(QUESTIONS.map((q) => q.id));
  const unknown = Object.keys(raw).filter((k) => !ids.has(k));
  const first = pending[0]?.spec.group;
  if (!first) return { answers, errors, unknown };
  return {
    answers,
    errors,
    unknown,
    group: {
      id: first,
      title: groupTitle(first),
      questions: pending.filter((p) => p.spec.group === first).map((p) => p.question),
    },
  };
}

/** The specs that apply, in order, for prompting one question at a time in a terminal. */
export function* questionsInOrder(base: Omit<QuestionContext, "answers">, answers: Answers): Generator<{ question: Question; group: GroupId }> {
  for (const spec of QUESTIONS) {
    const ctx = { ...base, answers };
    if (spec.when && !spec.when(ctx)) continue;
    yield { question: materialize(spec, ctx), group: spec.group };
  }
}

/** Builds `oaken.config.json` from a complete set of answers. */
export function configFromAnswers(answers: Answers, found: Detected): OakenConfig {
  const text = (id: string) => (typeof answers[id] === "string" ? (answers[id] as string) : "");
  const extras = Array.isArray(answers.modules) ? answers.modules : [];
  const name = text("name");
  const stack = text("stack");
  const linearProject = text("linearProject") || name;
  const ios = stack === IOS_STACK;

  const config: OakenConfig = {
    project: { name, ...(linearProject !== name ? { internalName: linearProject } : {}) },
    github: { repo: text("repo") },
    linear: {
      team: text("linearTeam"),
      teamKey: text("linearTeamKey"),
      project: linearProject,
      ...(text("linearProjectUrl") ? { projectUrl: text("linearProjectUrl") } : {}),
    },
    modules: ["core", text("release"), ...(stack && stack !== "none" ? [stack] : []), ...extras],
  };
  if (text("productionUrl")) config.domains = { production: text("productionUrl") };
  if (!ios && (found.verify || found.coverage)) {
    config.commands = {
      ...(found.verify ? { verify: found.verify } : {}),
      ...(found.coverage ? { coverage: found.coverage } : {}),
    };
  }
  if (extras.includes("design-lane")) config.figma = { fileUrl: text("figmaUrl") };
  if (extras.includes("postman")) {
    config.postman = {
      workspace: text("postmanWorkspace"),
      workspaceId: text("postmanWorkspaceId"),
      collection: text("postmanCollection"),
    };
  }
  if (ios) {
    config.ios = {
      bundleId: text("iosBundleId"),
      deploymentTarget: text("iosDeploymentTarget") || IOS_DEFAULT_DEPLOYMENT_TARGET,
      ...(text("iosTeamId") ? { teamId: text("iosTeamId") } : {}),
      ...(text("iosBackend") === "supabase" ? { backend: "supabase" as const } : {}),
      ...(found.hasXcodeProject ? { scheme: text("iosScheme"), xcodegen: false } : {}),
    };
  }
  if (extras.includes("cloud-agents")) {
    const supabase = stack === "stack-nextjs-supabase";
    config.cloud = {
      services: supabase ? ["docker", "supabase"] : [],
      cliTools: supabase ? ["supabase", "gh"] : ["gh"],
    };
  }
  return config;
}

/** One line per setting, for the review step in both the terminal and agent flows. */
export function summarize(config: OakenConfig): string[] {
  const lines = [
    `Product: ${config.project.name}`,
    `GitHub: ${config.github.repo}`,
    `Linear: ${config.linear.team} (${config.linear.teamKey}), project ${config.linear.project}`,
    `Modules: ${config.modules.join(", ")}`,
  ];
  if (config.domains?.production) lines.push(`Production: ${config.domains.production}`);
  if (config.figma) lines.push(`Figma: ${config.figma.fileUrl}`);
  if (config.postman) lines.push(`Postman: ${config.postman.workspace} / ${config.postman.collection}`);
  if (config.ios) {
    lines.push(
      `iOS: ${config.ios.bundleId}, iOS ${config.ios.deploymentTarget}+, backend ${config.ios.backend ?? "none"}${config.ios.teamId ? `, team ${config.ios.teamId}` : ""}`,
    );
  }
  return lines;
}
