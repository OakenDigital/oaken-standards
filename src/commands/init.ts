import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import * as p from "@clack/prompts";
import { ConfigError, IOS_STACK, resolveConfig, validateConfig, writeConfigFile, type OakenConfig } from "../config.js";
import { detect } from "../detect.js";
import { writeLock } from "../lock.js";
import { loadManifests } from "../manifest.js";
import { log, printActions } from "../output.js";
import { cliCommand, CONFIG_FILE } from "../paths.js";
import { applyPlan, BLOCKING_KINDS, planProject, type Action } from "../plan.js";
import { lockBase, renderFor } from "../project.js";
import {
  checkAnswer,
  configFromAnswers,
  evaluate,
  groupTitle,
  questionsInOrder,
  summarize,
  type AnswerValue,
  type Answers,
  type GroupId,
  type Question,
} from "../questions.js";
import { VERSION } from "../version.js";

export interface InitOptions {
  cwd: string;
  config?: string;
  dryRun?: boolean;
  /** Print the next questions as JSON for an AI agent to ask in its own harness. */
  agent?: boolean;
  /** Answers so far for the agent protocol: inline JSON, a file path, or "-" for stdin. Implies `agent`. */
  answers?: string;
  /** Reads stdin for `--answers -`; replaceable in tests. */
  readStdin?: () => string;
}

function nextSteps(config: OakenConfig): string[] {
  const steps = ["Fill in the Product section of AGENTS.md and docs/roadmap.md."];
  if (config.modules.includes(IOS_STACK)) {
    steps.push(
      "On a Mac with Xcode, run `scripts/oaken/ios.sh bootstrap`, then `scripts/oaken/ios.sh test`.",
      "Fill in Config/Local.xcconfig (gitignored) from Config/Local.example.xcconfig.",
    );
  }
  steps.push("Commit and open a PR.", "Run `oaken linear-setup` for the Linear checklist.");
  if (config.modules.includes("cloud-agents")) steps.push("Set up cloud agents: docs/oaken/cloud-agents.md.");
  return steps;
}

const WEB_STACKS = new Set(["stack-nextjs-supabase", "stack-nextjs-neon"]);

/** A new web project needs its app scaffolded before init: create-next-app refuses a folder with files in it. */
function scaffoldFirst(cwd: string, answers: Answers) {
  const stack = answers.stack;
  if (typeof stack !== "string" || !WEB_STACKS.has(stack) || existsSync(path.join(cwd, "package.json"))) return undefined;
  const isRepo = existsSync(path.join(cwd, ".git"));
  return {
    why: "This folder has no app yet, and create-next-app only runs in a folder without Oaken's files. Scaffold the app now, then run the same command with the same answers again.",
    commands: [
      "pnpm create next-app@latest . --yes --ts --tailwind --eslint --app --src-dir --use-pnpm --import-alias '@/*'",
      "pnpm dlx shadcn@latest init --defaults",
      ...(stack === "stack-nextjs-supabase" ? ["supabase init"] : []),
      ...(isRepo ? [] : ["git init"]),
      "git add -A && git commit -m 'Initial scaffold'",
    ],
  };
}

function cancelled(): never {
  p.cancel("Cancelled. Nothing was written.");
  process.exit(1);
}

function answer<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) cancelled();
  return value as Exclude<T, symbol>;
}

async function ask(question: Question): Promise<AnswerValue> {
  const options = (question.options ?? []).map((o) => ({ value: o.value, label: o.label, hint: o.hint }));
  switch (question.kind) {
    case "text": {
      const message = question.hint ? `${question.message} (${question.hint})` : question.message;
      const value = answer(
        await p.text({
          message,
          placeholder: question.placeholder,
          initialValue: typeof question.default === "string" ? question.default : undefined,
          validate: (v) => {
            const result = checkAnswer(question, v ?? "");
            return "error" in result ? result.error : undefined;
          },
        }),
      );
      return value.trim();
    }
    case "select":
      return answer(
        await p.select({
          message: question.message,
          options,
          initialValue: typeof question.default === "string" ? question.default : undefined,
        }),
      );
    case "multiselect":
      return answer(
        await p.multiselect({
          message: `${question.message} (space to toggle)`,
          options,
          required: question.required,
          initialValues: Array.isArray(question.default) ? question.default : [],
        }),
      );
    case "confirm":
      return answer(await p.confirm({ message: question.message })) ? "yes" : "no";
  }
}

async function promptConfig(cwd: string, dryRun: boolean | undefined): Promise<OakenConfig> {
  const found = detect(cwd);
  const base = { found, manifests: loadManifests(), dryRun };
  p.intro("Oaken Standards — new project setup");

  const answers: Answers = {};
  let shownGroup: GroupId | undefined;
  for (const { question, group } of questionsInOrder(base, answers)) {
    if (group !== shownGroup) {
      shownGroup = group;
      if (group === "review") p.note(summarize(configFromAnswers(answers, found)).join("\n"), groupTitle(group));
    }
    answers[question.id] = await ask(question);
  }
  if (answers.confirm === "no") cancelled();
  return configFromAnswers(answers, found);
}

interface Prepared {
  config: OakenConfig;
  project: { resolved: ReturnType<typeof resolveConfig>; manifests: ReturnType<typeof loadManifests> };
  actions: Action[];
}

function prepare(cwd: string, raw: unknown): Prepared {
  const manifests = loadManifests();
  const config = validateConfig(raw, manifests);
  const project = { resolved: resolveConfig(config), manifests };
  const actions = planProject({ cwd, rendered: renderFor(project), lock: undefined });
  return { config, project, actions };
}

function write(cwd: string, prepared: Prepared) {
  writeConfigFile(cwd, prepared.config);
  const result = applyPlan(cwd, prepared.actions, lockBase(prepared.project));
  writeLock(cwd, result.lock);
  return result;
}

export async function runInit(options: InitOptions): Promise<number> {
  if (options.agent || options.answers !== undefined) return runAgentInit(options);

  const { cwd } = options;
  if (existsSync(path.join(cwd, CONFIG_FILE))) {
    log.fail(`${CONFIG_FILE} already exists. Use \`oaken sync\` to update or \`oaken add <module>\` to add modules.`);
    return 1;
  }

  let raw: unknown;
  if (options.config) {
    raw = JSON.parse(readFileSync(path.resolve(cwd, options.config), "utf8"));
  } else if (process.stdin.isTTY) {
    raw = await promptConfig(cwd, options.dryRun);
  } else {
    log.fail("No terminal for prompts. Pass --config <file> with an oaken.config.json to use.");
    log.info("  AI agents: run `oaken init --agent` instead, and ask the user the questions it prints.");
    return 1;
  }

  const prepared = prepare(cwd, raw);
  const blocking = prepared.actions.filter((a) => BLOCKING_KINDS.has(a.kind));
  if (blocking.length) {
    printActions(blocking);
    log.fail("Fix the files above (unbalanced Oaken markers) and run init again.");
    return 1;
  }

  log.heading(options.dryRun ? "Would write:" : "Writing:");
  printActions(prepared.actions);
  if (options.dryRun) return 0;

  const result = write(cwd, prepared);
  log.ok(`Wrote ${result.written.length} files, ${CONFIG_FILE}, and .oaken/lock.json`);
  if (result.conflictCopies.length) {
    log.warn(`${result.conflictCopies.length} existing files need a manual merge. Compare each with its .oaken-new copy:`);
    for (const copy of result.conflictCopies) log.info(`    ${copy}`);
    log.dim("  Copy the <!-- BEGIN:oaken:... --> blocks into your file (or replace it), delete the .oaken-new copy, then run `oaken sync`.");
  }
  log.heading("Next steps");
  nextSteps(prepared.config).forEach((step, i) => log.info(`  ${i + 1}. ${step}`));
  return 0;
}

// --- Agent protocol ------------------------------------------------------------

export const AGENT_INSTRUCTIONS = [
  "You are running Oaken Standards setup on the user's behalf. These are the questions `oaken init` asks in a terminal; ask them in your own interface instead.",
  "1. Ask the user every question in `questions`. Never answer one yourself, even when you can guess. A `default` is a suggestion to offer, not an answer. When the user's request already points to another option (for example they asked for an iOS app), recommend that option instead of the `default`.",
  "2. Ask the whole group in one turn. Use your harness's structured question tool when it has one (for example AskQuestion in Cursor or AskUserQuestion in Claude Code) for `select`, `multiselect`, and `confirm` questions: one choice per entry in `options`, using `label` and `hint`, with the `default` first and marked recommended. `multiselect` allows several choices and, unless `required`, none.",
  "3. Ask `text` questions in chat, or as a question whose choices are the `default` plus free text. Offer the `default` when there is one. Optional text the user skips is \"\".",
  "4. Run the command again with `--answers` set to a JSON object: the `answers` from this output plus the user's new answers, keyed by question `id`. text and select take a string (the option `value`), multiselect an array of option values, confirm \"yes\" or \"no\". Pass the JSON inline in single quotes, or, if a value contains a single quote, write it to a temporary file outside the repo and pass the file path.",
  "5. If the output has `scaffoldFirst`, tell the user, run its `commands` in order from the repo root, then run the command again with the same answers. If one of those commands asks a question, ask the user.",
  "6. Repeat until `status` is \"done\". If `errors` is present, tell the user what was wrong and ask those questions again. If the user has no value yet for a required setting that a module needs (such as the design lane's Figma file), offer to leave that module out of `modules` for now; they can add it later with `oaken add <module>`.",
  "7. At the Review step, show the user `preview` (settings, and the files that will be created or need a manual merge) before asking them to confirm.",
  "8. When `status` is \"done\", tell the user what was written and walk them through `nextSteps`.",
].join("\n");

function emit(payload: Record<string, unknown>): void {
  process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
}

function emitError(message: string, extra: Record<string, unknown> = {}): number {
  emit({ oaken: VERSION, status: "error", message, ...extra });
  return 1;
}

function readAnswers(spec: string | undefined, cwd: string, readStdin: () => string): Record<string, unknown> {
  if (spec === undefined || spec.trim() === "") return {};
  const text = spec === "-" ? readStdin() : spec.trim().startsWith("{") ? spec : readFileSync(path.resolve(cwd, spec), "utf8");
  const parsed: unknown = JSON.parse(text);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("--answers must be a JSON object");
  return parsed as Record<string, unknown>;
}

function filePreview(actions: Action[]) {
  const create = actions.filter((a) => a.kind === "create").map((a) => a.target);
  const merge = actions.filter((a) => a.kind === "unmanaged").map((a) => a.target);
  return { create, ...(merge.length ? { manualMerge: merge } : {}) };
}

async function runAgentInit(options: InitOptions): Promise<number> {
  const { cwd } = options;
  if (existsSync(path.join(cwd, CONFIG_FILE))) {
    return emitError(`${CONFIG_FILE} already exists here. Run \`oaken sync\` to update or \`oaken add <module>\` to add modules.`);
  }

  let raw: Record<string, unknown>;
  try {
    raw = readAnswers(options.answers, cwd, options.readStdin ?? (() => readFileSync(0, "utf8")));
  } catch (error) {
    return emitError(`Could not read --answers: ${(error as Error).message}`);
  }

  const found = detect(cwd);
  const evaluation = evaluate(raw, { found, manifests: loadManifests(), dryRun: options.dryRun });
  const common = {
    oaken: VERSION,
    answers: evaluation.answers,
    ...(evaluation.unknown.length ? { unknownAnswers: evaluation.unknown } : {}),
  };

  if (evaluation.group) {
    const payload: Record<string, unknown> = {
      ...common,
      status: "needs-answers",
      instructions: AGENT_INSTRUCTIONS,
      step: evaluation.group.title,
      questions: evaluation.group.questions,
      ...(Object.keys(evaluation.errors).length ? { errors: evaluation.errors } : {}),
      ...(evaluation.group.id !== "project" && scaffoldFirst(cwd, evaluation.answers)
        ? { scaffoldFirst: scaffoldFirst(cwd, evaluation.answers) }
        : {}),
      next: `${cliCommand(VERSION)} init --answers '<JSON of answers plus the new ones>'${options.dryRun ? " --dry-run" : ""}`,
    };
    if (evaluation.group.id === "review") {
      const config = configFromAnswers(evaluation.answers, found);
      try {
        payload.preview = { settings: summarize(config), files: filePreview(prepare(cwd, config).actions) };
      } catch (error) {
        return emitError((error as Error).message, { ...common, ...(error instanceof ConfigError ? { problems: error.problems } : {}) });
      }
    }
    emit(payload);
    return 0;
  }

  if (evaluation.answers.confirm === "no") {
    emit({ ...common, status: "cancelled", message: "Cancelled. Nothing was written." });
    return 0;
  }

  let prepared: Prepared;
  try {
    prepared = prepare(cwd, configFromAnswers(evaluation.answers, found));
  } catch (error) {
    return emitError((error as Error).message, { ...common, ...(error instanceof ConfigError ? { problems: error.problems } : {}) });
  }
  const blocking = prepared.actions.filter((a) => BLOCKING_KINDS.has(a.kind));
  if (blocking.length) {
    return emitError("Some existing files have unbalanced Oaken markers. Fix them and run init again.", {
      ...common,
      files: blocking.map((a) => a.target),
    });
  }

  if (options.dryRun) {
    emit({ ...common, status: "dry-run", config: prepared.config, files: filePreview(prepared.actions) });
    return 0;
  }

  const result = write(cwd, prepared);
  emit({
    ...common,
    status: "done",
    config: prepared.config,
    written: [CONFIG_FILE, ".oaken/lock.json", ...result.written],
    ...(result.conflictCopies.length
      ? {
          manualMerge: result.conflictCopies,
          manualMergeHelp:
            "Each existing file was left alone and the generated version written next to it as <file>.oaken-new. Copy the <!-- BEGIN:oaken:... --> blocks into the file (or replace it), delete the .oaken-new copy, then run `oaken sync`.",
        }
      : {}),
    nextSteps: nextSteps(prepared.config),
  });
  return 0;
}
