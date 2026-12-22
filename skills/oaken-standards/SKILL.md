---
name: oaken-standards
description: Set up a project with Oaken Standards, Oaken Digital's engineering and agent standards (AGENTS.md, docs/oaken, Cursor rules, CI checks, web or iOS stack). Use when the user says to use Oaken Standards, start an Oaken project, add the Oaken standards to a repo, or run oaken init, sync, add, or check.
---

# Oaken Standards

`@oakendigital/standards` is the `oaken` CLI. In a terminal, `oaken init` asks the user a series of questions. You ask those same questions in your own interface instead, and the CLI does the rest.

## Run the CLI

From the repo root:

```bash
pnpm dlx @oakendigital/standards init --agent
```

The package is on GitHub Packages. If the install fails with 401 or 404, the machine needs `NODE_AUTH_TOKEN` (a GitHub token with `read:packages`) and these lines in `~/.npmrc`:

```text
@oakendigital:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
```

If you cannot get registry access, clone `https://github.com/OakenDigital/oaken-standards`, run `pnpm install && pnpm build` there, and use `node <clone>/dist/cli.js` in place of `pnpm dlx @oakendigital/standards`. Tell the user which one you used.

## Ask the questions

The command prints JSON. Follow its `instructions` field exactly. In short:

1. `status: "needs-answers"` lists the `questions` for one `step` (Project, GitHub and Linear, Modules, Module settings, Review). Ask the user every question in that step in one turn, with your structured question tool (AskQuestion in Cursor, AskUserQuestion in Claude Code) for choices and in chat for free text. Never answer for the user; offer the `default` as the suggested choice.
2. Run the command again with all answers so far, keyed by question `id`:

   ```bash
   pnpm dlx @oakendigital/standards init --answers '{"name":"Ledgerly","stack":"stack-nextjs-supabase", ...}'
   ```

3. If the output has `scaffoldFirst`, tell the user, run those commands, and run the same `--answers` command again.
4. At the Review step, show `preview` before asking for confirmation.
5. Stop when `status` is `done`, `cancelled` or `error`. On `done`, tell the user what was written and walk through `nextSteps`.

`--dry-run` previews the files without writing anything.

## After init

- Read the new `AGENTS.md` and follow it. It wins over this skill and over personal rules.
- Commit the generated files on a branch and open a PR, following the repo's release flow in `docs/oaken/release.md`.
- iOS projects build only on macOS with Xcode: `scripts/oaken/ios.sh bootstrap`, then `scripts/oaken/ios.sh test`. On Linux, say the build is unverified instead of skipping it silently.

## Other commands

| Command | Use |
|---|---|
| `oaken sync` | Update managed files to the current standards |
| `oaken add <module>` | Turn on a module |
| `oaken check` | CI check that managed files are current |
| `oaken doctor` | Check the local setup and environment variables |
| `oaken modules` | List modules |
| `oaken linear-setup` | Linear statuses, labels and agent access |

All run as `pnpm dlx @oakendigital/standards <command>`. In a repo that already has `oaken.config.json`, never run `init`; use `sync` or `add`.
