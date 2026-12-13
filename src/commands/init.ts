import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import * as p from "@clack/prompts";
import { resolveConfig, validateConfig, writeConfigFile, type OakenConfig } from "../config.js";
import { detect } from "../detect.js";
import { writeLock } from "../lock.js";
import { loadManifests } from "../manifest.js";
import { log, printActions } from "../output.js";
import { CONFIG_FILE } from "../paths.js";
import { applyPlan, BLOCKING_KINDS, planProject } from "../plan.js";
import { lockBase, renderFor } from "../project.js";

export interface InitOptions {
  cwd: string;
  config?: string;
  dryRun?: boolean;
}

function cancelled(): never {
  p.cancel("Cancelled. Nothing was written.");
  process.exit(1);
}

function answer<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) cancelled();
  return value as Exclude<T, symbol>;
}

const required = (label: string) => (value: string | undefined) =>
  value && value.trim() ? undefined : `${label} is required`;

const optionalUrl = (value: string | undefined) => {
  if (!value || !value.trim()) return undefined;
  try {
    new URL(value);
    return undefined;
  } catch {
    return "Enter a full URL, or leave blank";
  }
};

async function promptConfig(cwd: string): Promise<OakenConfig> {
  const found = detect(cwd);
  const manifests = loadManifests();
  p.intro("Oaken Standards — new project setup");

  const name = answer(await p.text({ message: "Product name (what users see)", initialValue: found.name, validate: required("Product name") }));
  const linearTeam = answer(await p.text({ message: "Linear team name", validate: required("Linear team") }));
  const linearTeamKey = answer(
    await p.text({
      message: "Linear team key (the prefix of issue IDs, e.g. ENG in ENG-123)",
      validate: (v) => (v && /^[A-Z][A-Z0-9]*$/.test(v) ? undefined : "Use the uppercase team key"),
    }),
  );
  const linearProject = answer(
    await p.text({ message: "Linear project name", initialValue: name, validate: required("Linear project") }),
  );
  const projectUrl = answer(
    await p.text({ message: "Linear project URL (optional)", placeholder: "https://linear.app/<workspace>/project/...", validate: optionalUrl }),
  );
  const repo = answer(
    await p.text({
      message: "GitHub repo",
      initialValue: found.repo ?? `OakenDigital/${found.name ?? ""}`,
      validate: (v) => (v && /^[\w.-]+\/[\w.-]+$/.test(v) ? undefined : "Use Owner/repo"),
    }),
  );
  const release = answer(
    await p.select({
      message: "Release flow",
      initialValue: "release-uat",
      options: [
        { value: "release-uat", label: "feature → uat → main", hint: "recommended" },
        { value: "release-trunk", label: "feature → main", hint: "prototypes and small tools" },
      ],
    }),
  );
  const stack = answer(
    await p.select({
      message: "Stack",
      initialValue: found.stack ?? "stack-nextjs-supabase",
      options: [
        { value: "stack-nextjs-supabase", label: "Next.js + Supabase", hint: "Oaken default" },
        { value: "stack-nextjs-neon", label: "Next.js + Neon (SQLite locally)" },
        { value: "none", label: "None / other" },
      ],
    }),
  );

  const optional = [...manifests.values()].filter((m) => !m.group && m.id !== "core");
  const defaults = ["design-lane", "e2e-lane", "cloud-agents"];
  if (found.usesSentry) defaults.push("sentry");
  if (found.usesStatsig) defaults.push("statsig");
  const extras = answer(
    await p.multiselect({
      message: "Modules (space to toggle)",
      required: false,
      initialValues: defaults.filter((d) => manifests.has(d)),
      options: optional.map((m) => ({ value: m.id, label: m.title, hint: m.description })),
    }),
  );

  const production = answer(
    await p.text({ message: "Production URL (optional)", placeholder: "https://example.com", validate: optionalUrl }),
  );

  const config: OakenConfig = {
    project: { name: name.trim(), ...(linearProject.trim() !== name.trim() ? { internalName: linearProject.trim() } : {}) },
    github: { repo: repo.trim() },
    linear: {
      team: linearTeam.trim(),
      teamKey: linearTeamKey.trim(),
      project: linearProject.trim(),
      ...(projectUrl?.trim() ? { projectUrl: projectUrl.trim() } : {}),
    },
    modules: ["core", release, ...(stack === "none" ? [] : [stack]), ...extras],
    ...(production?.trim() ? { domains: { production: production.trim() } } : {}),
    commands: { verify: found.verify, ...(found.coverage ? { coverage: found.coverage } : {}) },
  };

  if (extras.includes("design-lane")) {
    const fileUrl = answer(
      await p.text({ message: "Figma file URL", placeholder: "https://www.figma.com/design/...", validate: (v) => (v ? optionalUrl(v) : "Required for the design lane") }),
    );
    config.figma = { fileUrl: fileUrl.trim() };
  }
  if (extras.includes("postman")) {
    const workspace = answer(await p.text({ message: "Postman workspace name", initialValue: name, validate: required("Workspace") }));
    const workspaceId = answer(await p.text({ message: "Postman workspace ID", validate: required("Workspace ID") }));
    const collection = answer(
      await p.text({ message: "Postman collection name", initialValue: `${name} API`, validate: required("Collection") }),
    );
    config.postman = { workspace, workspaceId, collection };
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

export async function runInit(options: InitOptions): Promise<number> {
  const { cwd } = options;
  if (existsSync(path.join(cwd, CONFIG_FILE))) {
    log.fail(`${CONFIG_FILE} already exists. Use \`oaken sync\` to update or \`oaken add <module>\` to add modules.`);
    return 1;
  }

  let raw: unknown;
  if (options.config) {
    raw = JSON.parse(readFileSync(path.resolve(cwd, options.config), "utf8"));
  } else if (process.stdin.isTTY) {
    raw = await promptConfig(cwd);
  } else {
    log.fail("No terminal for prompts. Pass --config <file> with an oaken.config.json to use.");
    return 1;
  }

  const manifests = loadManifests();
  const config = validateConfig(raw, manifests);
  const project = { resolved: resolveConfig(config), manifests };
  const rendered = renderFor(project);
  const actions = planProject({ cwd, rendered, lock: undefined });

  const blocking = actions.filter((a) => BLOCKING_KINDS.has(a.kind));
  if (blocking.length) {
    printActions(blocking);
    log.fail("Fix the files above (unbalanced Oaken markers) and run init again.");
    return 1;
  }

  log.heading(options.dryRun ? "Would write:" : "Writing:");
  printActions(actions);
  if (options.dryRun) return 0;

  writeConfigFile(cwd, config);
  const result = applyPlan(cwd, actions, lockBase(project));
  writeLock(cwd, result.lock);

  log.ok(`Wrote ${result.written.length} files, ${CONFIG_FILE}, and .oaken/lock.json`);
  if (result.conflictCopies.length) {
    log.warn(`${result.conflictCopies.length} existing files need a manual merge. Compare each with its .oaken-new copy:`);
    for (const copy of result.conflictCopies) log.info(`    ${copy}`);
    log.dim("  Copy the <!-- BEGIN:oaken:... --> blocks into your file (or replace it), delete the .oaken-new copy, then run `oaken sync`.");
  }
  log.heading("Next steps");
  log.info("  1. Fill in the Product section of AGENTS.md and docs/roadmap.md.");
  log.info("  2. Commit and open a PR.");
  log.info("  3. Run `oaken linear-setup` for the Linear checklist.");
  log.info("  4. Set up cloud agents: docs/oaken/cloud-agents.md (if the cloud-agents module is on).");
  return 0;
}
