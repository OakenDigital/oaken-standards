#!/usr/bin/env node
import path from "node:path";
import { parseArgs } from "node:util";
import { runAdd } from "./commands/add.js";
import { runCheck } from "./commands/check.js";
import { runDoctor } from "./commands/doctor.js";
import { runInit } from "./commands/init.js";
import { runLinearSetup } from "./commands/linear-setup.js";
import { runModules } from "./commands/modules.js";
import { runSetupMachine } from "./commands/setup-machine.js";
import { runSync } from "./commands/sync.js";
import { ConfigError } from "./config.js";
import { log } from "./output.js";
import { VERSION } from "./version.js";

const HELP = `oaken ${VERSION} — Oaken Digital standards for every project

Usage: oaken <command> [options]

Commands
  init                 Add the standards to this repo (prompts, --config <file>, or --agent)
  add <module...>      Enable modules and generate their files
  sync                 Regenerate files with this version; opens nothing, writes locally
  check                Fail if generated files drift from the pinned version (for CI)
  modules              List modules; ● marks the ones this project uses
  doctor               Check tools, config, lockfile, and .env.local
  linear-setup         Linear checklist + agent prompt (Linear MCP); with LINEAR_API_KEY,
                       create missing statuses and labels through the API
  setup-machine        Check this machine can run oaken; print suggested Cursor rules

Options
  --cwd <dir>          Project directory (default: current directory)
  --config <file>      init: read config from a file instead of prompting
  --agent              init: print the next questions as JSON for an AI agent to ask
                       the user in its own interface (see the printed instructions)
  --answers <json>     init: answers so far for --agent, as inline JSON, a file path,
                       or - for stdin; prints the next questions or writes the files
  --install-skill      setup-machine: install the Oaken Standards agent skill for
                       Cursor and Claude Code in your home directory
  --dry-run            Show what would change without writing
  --force              sync: overwrite hand edits to Oaken-managed files and blocks
  --write-npmrc        setup-machine: add the @oakendigital registry to ~/.npmrc
  --prompt             linear-setup: print only the agent prompt
  -v, --version        Print the version
  -h, --help           Show this help

Docs: https://github.com/OakenDigital/oaken-standards/blob/main/docs/getting-started.md`;

async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      cwd: { type: "string" },
      config: { type: "string" },
      agent: { type: "boolean" },
      answers: { type: "string" },
      "install-skill": { type: "boolean" },
      "dry-run": { type: "boolean" },
      force: { type: "boolean" },
      "write-npmrc": { type: "boolean" },
      prompt: { type: "boolean" },
      version: { type: "boolean", short: "v" },
      help: { type: "boolean", short: "h" },
    },
  });

  if (values.version) {
    log.info(VERSION);
    return 0;
  }
  const [command, ...rest] = positionals;
  if (values.help || !command) {
    log.info(HELP);
    return command || values.help ? 0 : 2;
  }

  const cwd = path.resolve(values.cwd ?? process.cwd());
  const dryRun = values["dry-run"];
  switch (command) {
    case "init":
      return runInit({ cwd, config: values.config, dryRun, agent: values.agent, answers: values.answers });
    case "add":
      if (!rest.length) {
        log.fail("Usage: oaken add <module...>");
        return 2;
      }
      return runAdd({ cwd, modules: rest, dryRun });
    case "sync":
      return runSync({ cwd, dryRun, force: values.force });
    case "check":
      return runCheck({ cwd });
    case "modules":
      return runModules({ cwd });
    case "doctor":
      return runDoctor({ cwd });
    case "linear-setup":
      return runLinearSetup({ cwd, dryRun, prompt: values.prompt });
    case "setup-machine":
      return runSetupMachine({ writeNpmrc: values["write-npmrc"], installSkill: values["install-skill"] });
    default:
      log.fail(`Unknown command "${command}".\n`);
      log.info(HELP);
      return 2;
  }
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (error: unknown) => {
    if (error instanceof ConfigError) log.fail(error.message);
    else if (error instanceof Error) log.fail(error.message);
    else log.fail(String(error));
    process.exitCode = 1;
  },
);
