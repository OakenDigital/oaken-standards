---
name: oaken-standards
description: Set up a project with Oaken Standards, Oaken Digital's engineering and agent standards (AGENTS.md, docs/oaken, Cursor rules, CI checks, web or iOS stack). Use when the user says to use Oaken Standards (or oaken-standards), starts a new Oaken project of any kind, adds the Oaken standards to a repo, or runs oaken init, sync, add, or check.
---

# Oaken Standards

The standards live in the private repo `OakenDigital/oaken-standards`, which builds the `oaken` CLI (`@oakendigital/standards` on GitHub Packages). In a terminal, `oaken init` asks the user a series of setup questions. You ask those same questions in chat instead, and the CLI writes the files. This works the same on the user's computer and in a cloud agent.

## New project: setup comes first

When the user asks for a new project and says to use Oaken Standards, run setup before you write any app code, whatever the technology: iOS, Next.js, Node, Cloudflare Workers, or anything else.

- Use the request to pick suggested answers, for example a name, and the iOS stack for "an iOS app in Swift". Offer them as the defaults, and still ask every question.
- When no stack option fits (Node, Workers, a CLI), suggest "Other". After setup, build the app in the stack the user asked for and describe that stack in `AGENTS.md`.
- Setup asks for the GitHub repo (`owner/name`). If that repo doesn't exist yet, say so; create it only if the user agrees and you have a tool that can.
- Setup asks for the Linear team name and key. If you can reach Linear (MCP or plugin), list the teams and suggest one.
- If you are not in a git repo, make a new empty folder named after the project (from the request; rename it later if the user picks another name) and run `git init` there first.

## Get the CLI

Use the first option that works, and tell the user which one you used. Below, `<oaken>` stands for the command it gives you.

1. **Registry**, when `NODE_AUTH_TOKEN` is set (a classic GitHub token with `read:packages`; GitHub's npm registry wants one even for public packages). Add these lines to `~/.npmrc` if they are missing:

   ```text
   @oakendigital:registry=https://npm.pkg.github.com
   //npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
   ```

   `<oaken>` is `pnpm dlx @oakendigital/standards@latest`. `init --agent` needs version 0.2.0 or later (`<oaken> --version`). If the install fails with 401 or 404, or the version is older, go on to option 2.

2. **Clone**, when git can read the repo (your git credentials, or `gh` signed in):

   ```bash
   git clone --depth 1 https://github.com/OakenDigital/oaken-standards.git ~/.oaken-standards
   cd ~/.oaken-standards && corepack pnpm install --frozen-lockfile && corepack pnpm build
   ```

   `<oaken>` is `node ~/.oaken-standards/dist/cli.js`, run from the project folder. If the clone is refused and you have a tool to request access to a repo (Cursor cloud agents may), request `https://github.com/OakenDigital/oaken-standards` and clone again.

3. **Copy through your GitHub tools**, when you can read the repo with a GitHub file tool but git can't (for example Cursor's `get_git_tree` and `get_file_contents`). Copy `package.json`, `pnpm-lock.yaml`, `tsconfig*.json`, `CHANGELOG.md`, and the `src/`, `modules/`, `machine/` and `skills/` folders from the `main` branch into `~/.oaken-standards`, keeping every file byte for byte (compare `git hash-object` with the tree's blob SHA), then install and build as in option 2. This takes about a hundred tool calls; tell the user that adding `NODE_AUTH_TOKEN` once as a cloud agent secret makes option 1 work instead.

If none works, stop and tell the user what failed. Don't write the standards by hand.

## Ask the questions

From the project folder, run `<oaken> init --agent`. It prints JSON. Follow its `instructions` field exactly. In short:

1. `status: "needs-answers"` lists the `questions` for one `step` (Project, GitHub and Linear, Modules, Module settings, Review). Ask the user every question in that step in one turn, with your structured question tool (AskQuestion in Cursor, AskUserQuestion in Claude Code) for choices and in chat for free text. Never answer for the user; offer the `default` as the suggested choice.
2. Run the command in `next` with all answers so far, keyed by question `id`:

   ```bash
   <oaken> init --answers '{"name":"Ledgerly","stack":"stack-nextjs-supabase", ...}'
   ```

3. If the output has `scaffoldFirst`, tell the user, run those commands, and run the same `--answers` command again.
4. At the Review step, show `preview` before asking for confirmation.
5. Stop when `status` is `done`, `cancelled` or `error`. On `done`, tell the user what was written and walk through `nextSteps`.

`--dry-run` previews the files without writing anything.

## After init

- Read the new `AGENTS.md` and follow it. It wins over this skill and over personal rules.
- Commit the generated files on a branch and open a PR, following the repo's release flow in `docs/oaken/release.md`.
- iOS projects build only on macOS with Xcode: `scripts/oaken/ios.sh bootstrap`, then `scripts/oaken/ios.sh test`. On Linux, including a Linux cloud agent, say the build is unverified instead of skipping it silently. The project's `.cursor/environment.json` asks for a macOS machine for later cloud agents.

## Other commands

| Command | Use |
|---|---|
| `oaken sync` | Update managed files to the current standards |
| `oaken add <module>` | Turn on a module |
| `oaken check` | CI check that managed files are current |
| `oaken doctor` | Check the local setup and environment variables |
| `oaken modules` | List modules |
| `oaken linear-setup` | Linear statuses, labels and agent access |

All run as `<oaken> <command>`. In a repo that already has `oaken.config.json`, never run `init`; use `sync` or `add`.
