# Getting started with Oaken Standards

Oaken Standards puts Oaken Digital's tech stack, documentation, Linear ticketing, release flow, and agent guardrails into a project. The standards are generated into the project repo and committed there, so every agent and every machine sees the same rules.

## Which section do I need?

| I want to… | Go to |
|---|---|
| Set up access to the standards for Oaken Digital (once, not per project) | [0. One-time setup](#0-one-time-setup-for-oaken-digital) |
| Use the tool on my laptop for the first time | [1. Set up your machine](#1-set-up-your-machine-once) |
| Start a brand-new project with the standards | [2. New project](#2-start-a-new-project) |
| Start a project by telling an AI agent to "use Oaken Standards" | [Start from an AI agent](#start-from-an-ai-agent) |
| Start an iOS app | [New iOS app](#new-ios-app) |
| Add the standards to a project that already exists | [3. Existing project](#3-add-the-standards-to-an-existing-project) |
| Let cloud agents work on a project | [4. Cloud agent environment](#4-set-up-a-cloud-agent-environment) |
| Set up Linear for a project | [5. Linear](#5-set-up-linear-for-a-project) |
| Know which agent role to run | [6. Day to day](#6-day-to-day-which-agent-role-to-run) |
| Pull the latest standards into a project | [7. Update a project](#7-update-a-project-to-the-latest-standards) |
| Turn a module on or off | [7. Update a project](#change-modules) |
| Change the standards themselves | [8. Change the standards](#8-change-the-standards-themselves) |
| Fix a problem | [9. Troubleshooting](#9-troubleshooting) |

## How it fits together

- The standards live in **`OakenDigital/oaken-standards`** and are released as the npm package **`@oakendigital/standards`** on GitHub Packages. The repo and the package are public ([0. One-time setup](#0-one-time-setup-for-oaken-digital)), so anyone can clone and build the CLI. The command is `oaken`, run with `pnpm dlx`; it is never a project dependency.
- `oaken init` writes the standards **into your project repo**. You commit them like any other code.
- **Cloud agents need nothing extra.** They clone the project repo, which already contains the standards, and run the repo's setup script.
- **Personal machines need nothing extra to work on a project.** You only need the tool when you create, update, or check standards.
- **Updates are pull requests.** Nothing changes in a project until someone merges an update.

What `oaken init` adds to a project (depending on the modules you pick):

```text
AGENTS.md                        # main agent guide; read by Cursor, Codex, Claude Code
CLAUDE.md                        # points Claude Code at AGENTS.md
oaken.config.json                # project values: name, Linear, domains, modules
.oaken/lock.json                 # pinned standards version and file hashes
.cursor/rules/oaken-*.mdc        # short always-on rules
.cursor/environment.json         # cloud agent setup entry point (cloud-agents)
docs/oaken/*.md                  # roles, Linear workflow and access, delivery, definition of done, release, stack docs
docs/oaken/agents/*.md           # one doc per role, plus pasteable scheduled-run prompts
scripts/oaken/linear.mjs         # Linear API fallback for agents without Linear MCP
scripts/oaken/agent-setup.sh     # installs tools and starts services in agent VMs (cloud-agents)
scripts/oaken/create-uat-release-branch.sh   # conflicting uat → main promotes (release-uat)
.github/workflows/oaken-*.yml    # drift check, uat → main enforcement, release PR, coverage
.github/pull_request_template.md # project-owned; created once
docs/roadmap.md                  # project-owned; created once
docs/owners-manual/README.md     # project-owned; created once
```

There are three kinds of generated file:

- **Managed** (`docs/oaken/**`, `scripts/oaken/**`, `oaken-*` rules and workflows): replaced on every update. Don't edit them; `oaken-check` fails in CI and sync refuses to overwrite hand edits until you move them out.
- **Blocks** (`AGENTS.md`, `CLAUDE.md`): only the text between `<!-- BEGIN:oaken:… -->` and `<!-- END:oaken:… -->` is managed. Everything outside the markers is yours (see [Where to put project rules](#where-to-put-project-rules)).
- **Scaffolds** (roadmap, owner's manual, PR template, personas, `.cursor/environment.json`): created once, then never touched again, even if you delete them.

---

## 0. One-time setup for Oaken Digital

Do this once. After it, no new project needs its own token, secret, or access list for the standards.

1. **Make the repo public:** repo **Settings → General → Danger Zone → Change visibility → Public**. Then any agent or person can clone and build the CLI with no token.
2. **Make the package public.** Open the [`standards` package](https://github.com/OakenDigital/oaken-standards/pkgs/npm/standards) → **Package settings** → **Change visibility** → **Public**. GitHub doesn't let you make a public package private again. From then on, every project's `oaken-check` workflow downloads the tool with the project's own built-in `GITHUB_TOKEN`, with no per-repo **Manage Actions access**.
3. **Paste the user rules into Cursor:** Cursor → **Settings → Rules → User Rules**, from [`machine/cursor-user-rules.md`](../machine/cursor-user-rules.md). User rules also apply in cloud agents, so a brand-new cloud agent knows what "use Oaken Standards" means before the project has any files.
4. **Optional: one registry secret for cloud agents.** GitHub's npm registry asks for a token even for public packages. In the Cursor Dashboard → **Cloud Agents → Secrets**, add `NODE_AUTH_TOKEN` once at user or team scope (not per repo): a classic GitHub token with only `read:packages`. Without it, cloud agents clone the public repo and build the CLI, which takes about a minute.

---

## 1. Set up your machine (once)

You need this only to run the `oaken` tool. Working on a project that already has the standards needs nothing beyond a normal clone.

1. **Install prerequisites:** Node 20.12+ (22 recommended), pnpm (`corepack enable`), and the GitHub CLI (`brew install gh`).
2. **Give `gh` permission to read packages** (GitHub Packages asks for a token even for public ones):

   ```bash
   gh auth login                      # if not already signed in
   gh auth refresh -s read:packages
   ```

3. **Tell pnpm where Oaken packages live.** Add to `~/.npmrc`:

   ```ini
   @oakendigital:registry=https://npm.pkg.github.com
   //npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
   ```

4. **Export the token in your shell profile** (`~/.zshrc`):

   ```bash
   export NODE_AUTH_TOKEN="$(gh auth token)"
   ```

5. **Check it works:**

   ```bash
   pnpm dlx @oakendigital/standards setup-machine
   ```

   It checks Node, pnpm, the `gh` token scope, `~/.npmrc`, and `NODE_AUTH_TOKEN`, and recommends `supabase`, Docker, and DinoStack. `--write-npmrc` adds the registry lines from step 3 for you.

   It also prints **suggested Cursor user rules** (Cursor → Settings → Rules). They make every repo's `AGENTS.md` win over personal rules, so your personal "branch from `main`" habit never overrides a project that uses `uat`. They also tell agents what to do when you say "use Oaken Standards". Projects never depend on anything on your machine.

6. **Optional: install the agent skill** so Cursor and Claude Code know how to run setup for you:

   ```bash
   pnpm dlx @oakendigital/standards setup-machine --install-skill
   ```

   It writes `~/.cursor/skills/oaken-standards/SKILL.md` and `~/.claude/skills/oaken-standards/SKILL.md`. Rerun it after updating the tool; `setup-machine` says when the installed skill is out of date.

---

## 2. Start a new project

1. **Create the repo** under the `OakenDigital` GitHub org and scaffold the app the usual way. For the default web stack:

   ```bash
   pnpm create next-app@latest my-project
   cd my-project
   pnpm dlx shadcn@latest init
   supabase init
   git init && git add -A && git commit -m "Initial scaffold"
   ```

2. **Create the Linear project** in your Linear team and copy its URL. Note the team's name and key (the prefix of issue IDs, such as `ENG` in `ENG-123`); init asks for both.

3. **Run init** from the repo root:

   ```bash
   pnpm dlx @oakendigital/standards init
   ```

   It detects what it can (GitHub remote, `uat` branch, stack, `package.json` scripts, Sentry, Statsig, Playwright) and asks for:

   | Prompt | Example |
   |---|---|
   | Product name | `Ledgerly` |
   | Linear team name and key | `Example Team`, `EXM` |
   | Linear project name and URL | `Acme Ledger`, `https://linear.app/<workspace>/project/...` |
   | GitHub repo | `example-org/acme-ledger`. Defaults to the folder's `origin` remote; with no remote, the owner is `OAKEN_GITHUB_OWNER` if set, else `OakenDigital` |
   | Release flow | `release-uat` (feature → `uat` → `main`) or `release-trunk` (feature → `main`) |
   | Stack | `stack-nextjs-supabase`, `stack-nextjs-neon`, `stack-ios-swiftui`, or none |
   | Modules | `design-lane` (Figma + UI agent), `e2e-lane` (Playwright + Test Engineer), `sentry`, `statsig`, `postman`, `cloud-agents` (recommended) |
   | Production URL | `https://ledgerly.example.com` |
   | Figma file, Postman workspace | only asked if those modules are on |
   | iOS bundle ID, minimum iOS, backend, Team ID | only asked for the iOS stack ([New iOS app](#new-ios-app)). The bundle ID defaults to `com.<repo owner>.<name>` |

   To skip the prompts, pass a config file: `pnpm dlx @oakendigital/standards init --config path/to/oaken.config.json`. `--dry-run` shows what would be written. From an AI agent, use `init --agent` ([Start from an AI agent](#start-from-an-ai-agent)). `pnpm dlx @oakendigital/standards modules` lists every module.

4. **Fill in the project-owned parts:**
   - `AGENTS.md` → **Product**: what the product is, who it's for, what's in and out of scope.
   - `AGENTS.md` → **Project hard rules**: anything specific to this product, numbered `P1`, `P2`, … (pricing, tenancy exceptions, domain rules).
   - `AGENTS.md` → **Layout**: key paths.
   - `docs/roadmap.md`: the ordered MVP. Agents use it to avoid inventing work.
   - Optional: `oaken.config.json` → `commands.coverage` (for example `{ "command": "pnpm test:coverage", "threshold": 80 }`) turns on the coverage workflow; then run `pnpm dlx @oakendigital/standards sync`.

5. **If you use `release-uat`, create the branch and protect `main`:**

   ```bash
   git checkout -b uat && git push -u origin uat
   ```

   In GitHub repo settings, add a ruleset on `main` that requires the `require-uat-into-main` check and allows **merge commits** for PRs into `main`. Keep **squash** for feature PRs into `uat`. Squashing `uat` into `main` breaks shared history and makes every later promote conflict. Make `uat` the repo's default branch so tools that ignore instructions still open PRs into it.

6. **CI access to the package:** nothing to do once the package is public ([0. One-time setup](#0-one-time-setup-for-oaken-digital)). While it is still private, open the package → **Package settings → Manage Actions access** → add the new repo with **Read**, or the `oaken-check` workflow can't download the tool.

7. **Commit and push:**

   ```bash
   git add -A
   git commit -m "Add Oaken Standards"
   git push
   ```

8. **Next:** [set up Linear](#5-set-up-linear-for-a-project) and [set up cloud agents](#4-set-up-a-cloud-agent-environment).

### Start from an AI agent

You can do steps 1 to 3 from Cursor, Claude Code, or another agent instead of a terminal. Open the empty project folder (or the existing repo) and say:

> Use Oaken Standards for this project.

The agent runs `pnpm dlx @oakendigital/standards init --agent`. That prints the same questions the terminal asks, as JSON, with instructions for the agent. The agent asks you each group of questions with its question tool (AskQuestion in Cursor, AskUserQuestion in Claude Code), never answers for you, and runs `init --answers '<json>'` with your answers until init writes the files. Before writing, it shows you the settings and the list of files.

For a new web project, init first returns the scaffold commands (`create-next-app`, `shadcn init`, `supabase init`) for the agent to run, because `create-next-app` only runs in a folder without Oaken's files.

This works for any kind of project (pick **Other** for Node, Cloudflare Workers, and other stacks without a stack module), and in a cloud agent with no project files yet. The agent asks the setup questions in chat before writing app code.

The agent finds out what "use Oaken Standards" means from the skill (step 6) on your machine, or from your Cursor user rules ([0. One-time setup](#0-one-time-setup-for-oaken-digital)) anywhere, including cloud agents. It gets the CLI from the registry when it has `NODE_AUTH_TOKEN`, and otherwise clones the public `OakenDigital/oaken-standards` repo and builds it.

To script it yourself: `init --agent` prints the first questions; `init --answers answers.json` (or `-` for stdin) takes the answers so far; `--dry-run` previews without writing.

### New iOS app

1. **Create the repo** (under the `OakenDigital` GitHub org for Oaken projects), clone it, and run init from the empty repo (terminal or agent). Pick **iOS app (SwiftUI)** as the stack. Init asks for the bundle ID (it cannot change after the first App Store upload), the minimum iOS version, the backend (Supabase or none), and, optionally, your Apple Developer Team ID.
2. Init creates the app as well as the standards: an XcodeGen `project.yml`, `App/` with a SwiftUI entry point, unit and UI test targets, `Config/*.xcconfig`, SwiftLint and SwiftFormat configs, and `scripts/oaken/ios.sh`. The Xcode project itself is generated and gitignored; only `Package.resolved` from it is committed.
3. **On a Mac with Xcode:**

   ```bash
   scripts/oaken/ios.sh bootstrap   # installs xcodegen, swiftlint, swiftformat with Homebrew; generates the project
   cp Config/Local.example.xcconfig Config/Local.xcconfig   # if bootstrap did not create it; fill in values
   scripts/oaken/ios.sh test        # unit and UI tests on a simulator
   open <Scheme>.xcodeproj          # the product name without spaces; or: scripts/oaken/ios.sh run
   ```

4. Everything in `Config/Local.xcconfig` ships in the app bundle, so it holds publishable keys only. Write URLs as `https:/$()/host` there (`//` starts a comment in xcconfig files); `ios.sh config` does this when it writes values from environment variables.
5. Cloud agents for the repo run on macOS: `.cursor/environment.json` sets `"platform": "macos"`. Add the publishable keys as cloud secrets; setup writes them into `Config/Local.xcconfig`.
6. Continue with steps 4 to 8 above. Releases go through TestFlight and App Review, and a human uploads and submits every build (`docs/oaken/release.md` in the project explains the steps).

An iOS repo that already has a hand-maintained `.xcodeproj` keeps it: init detects it, asks for the scheme, and skips the XcodeGen scaffolds.

---

## 3. Add the standards to an existing project

This is also how to move a project that copied rules by hand onto the tool.

1. **Branch** from the integration branch (`uat` if it exists, otherwise `main`):

   ```bash
   git fetch origin && git checkout uat && git pull
   git checkout -b chore/adopt-oaken-standards
   ```

2. **Run init:**

   ```bash
   pnpm dlx @oakendigital/standards init
   ```

   Init never overwrites a file it doesn't manage. If `AGENTS.md`, `CLAUDE.md`, a doc, or a workflow already exists, it writes the generated version next to it as `<file>.oaken-new` and lists them.

3. **Merge each `.oaken-new` copy by hand:**
   - **`AGENTS.md` and `CLAUDE.md`:** copy the Oaken blocks (`<!-- BEGIN:oaken:… -->` to `<!-- END:oaken:… -->`) into your file. Keep product-specific content outside the blocks. Delete rules from your file that the blocks now cover, so nothing is said twice.
   - **Managed files** (for example `docs/oaken/release.md`): replace your file with the `.oaken-new` version. Move anything project-specific into a project-owned doc first.
   - Delete each `.oaken-new` file.
   - Old copies of the same rules elsewhere (for example `docs/agents/*.md`, `docs/linear-workflow.md`, `.github/workflows/enforce-uat-into-main.yml`) are not touched. Delete them or turn them into links to `docs/oaken/`, so agents don't read two versions. If a ruleset requires the old workflow's check, the new workflow uses the same check name (`require-uat-into-main`).

4. **Record and check the result:**

   ```bash
   pnpm dlx @oakendigital/standards sync     # adopts the merged files into .oaken/lock.json
   pnpm dlx @oakendigital/standards check
   ```

5. **Open a PR** into the integration branch. List any old project rules you removed or changed so a reviewer can confirm nothing was lost.

6. Do steps 5–6 of [New project](#2-start-a-new-project) if the repo doesn't already have a `uat` ruleset and package access.

---

## 4. Set up a cloud agent environment

A cloud agent starts in a fresh virtual machine with only the project repo. It doesn't have your laptop's settings, global rules, or tools. Everything it needs comes from the repo plus what you configure once in the agent product's dashboard. Turn on the `cloud-agents` module first (`pnpm dlx @oakendigital/standards add cloud-agents`).

### What's already in the repo

- `.cursor/environment.json` runs `bash scripts/oaken/agent-setup.sh` when the VM starts.
- `scripts/oaken/agent-setup.sh` installs dependencies (`pnpm install --frozen-lockfile`), installs command-line tools from `cloud.cliTools` (`supabase`, `gh`, `vercel`), starts the services in `cloud.services` (Docker, local Supabase), and lists missing `.env.local` keys by name. It is safe to re-run and never prints secret values.
- `AGENTS.md` has a **Cloud agent instructions** block: which role to follow on each kind of run, and which branch PRs target.
- `docs/oaken/cloud-agents.md` has the full dashboard checklist, Docker notes, and how to recreate `.env.local`.

You don't install Oaken Standards in the VM. The cloud agent never runs the `oaken` tool and never needs a GitHub Packages token.

### Cursor Cloud: one-time setup per project

Do this in the Cursor dashboard at [cursor.com/agents](https://cursor.com/agents):

1. **Repo access:** make sure the Cursor GitHub app can access the project repo.
2. **MCP servers:** connect **Linear** (recommended), plus Figma (if `design-lane`) and Postman (if `postman`). They are authenticated once in the dashboard; credentials are never committed.
3. **Secrets:** add the project's secrets for cloud agents. `docs/oaken/cloud-agents.md` lists the exact names for the project's modules. For the default web stack:

   | Secret | Notes |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Local Supabase values if the VM runs `supabase start`; never production keys |
   | `NEXT_PUBLIC_SITE_URL` | `http://127.0.0.1:3000` |
   | `LINEAR_API_KEY` | Only if Linear MCP isn't connected for cloud agents. Agents then use `node scripts/oaken/linear.mjs` |
   | `SENTRY_DSN`, `NEXT_PUBLIC_STATSIG_CLIENT_KEY`, others | Only if agents need to exercise those features |

4. **Test it:** start a cloud agent on the repo with a harmless prompt such as "Read AGENTS.md, check you can reach Linear, and run the verification commands." Confirm the setup script finished, Linear answered (MCP or the API fallback), and `pnpm test` ran.

### Cursor Cloud: scheduled role agents

Each role has a ready-made prompt in `docs/oaken/agents/`:

| Agent | Prompt file | Default schedule (UTC) | Needs |
|---|---|---|---|
| PM | `pm-cron-prompt.md` | `0 13 * * 1-5` | Linear |
| UI (if `design-lane`) | `ui-cron-prompt.md` | `0 15 * * 1-5` | Linear + Figma MCP |
| Developer | `dev-cron-prompt.md` | `0 */12 * * *` | Linear |
| Test Engineer (if `e2e-lane`) | `test-engineer-cron-prompt.md` | `0 17 * * 1-5` | Linear |

"Linear" means Linear MCP, or the `LINEAR_API_KEY` secret as a fallback. Change the schedules in `oaken.config.json` → `schedules`, then sync.

For each one: create a separate scheduled cloud agent, paste the prompt from the file, set the schedule, and confirm what the **Needs** column lists. Each prompt tells the agent to read the role docs from the repo on every run, so you rarely re-paste prompts after a standards update.

If the project uses `release-uat`, agents open PRs into `uat`. The prompts say so; also check any repo-level default branch in the dashboard.

### Other cloud agent products

Claude Code on the web, Codex, and similar products each have a setup-script setting. Point it at:

```bash
bash scripts/oaken/agent-setup.sh
```

Then add the same secrets, and connect Linear MCP if the product supports it (otherwise add `LINEAR_API_KEY`). Codex reads `AGENTS.md` directly; Claude Code reads `CLAUDE.md`, which imports `AGENTS.md`. `docs/oaken/linear-access.md` has the Linear MCP setup command for each tool.

### A new teammate's laptop

Clone the repo, then follow the project's `README.md`. No Oaken install is needed. For Linear, they connect Linear MCP in their editor (see `docs/oaken/linear-access.md`). If they'll run `oaken sync` or create projects, they also do [1. Set up your machine](#1-set-up-your-machine-once).

---

## 5. Set up Linear for a project

### How agents reach Linear

Every generated doc tells agents to reach Linear in this order:

1. **Linear MCP server or Linear plugin**, when the session has Linear tools.
2. **`LINEAR_API_KEY`** with `node scripts/oaken/linear.mjs` (same operations through Linear's API: `issue`, `list`, `create`, `move`, `comment`, `link`, `label`, `states`, `labels`, `query`).
3. **Neither:** the agent stops and reports. It never guesses ticket state.

Details and per-tool MCP setup: `docs/oaken/linear-access.md` in the project.

### Statuses and labels

Run:

```bash
pnpm dlx @oakendigital/standards linear-setup
```

It prints the statuses and labels this project's modules need, then:

- **With `LINEAR_API_KEY` set:** creates the missing statuses and labels through Linear's API, in workflow order. Anything it can't create (for example, the key isn't a workspace admin) is listed for you to add by hand. `--dry-run` only reports.
- **Without a key:** prints an agent prompt. Paste it into Cursor, Claude Code, or Codex with Linear MCP connected; the agent checks the team and creates missing labels. Linear MCP can't create workflow statuses, so the agent lists any missing statuses for you (or for the API path). `linear-setup --prompt | pbcopy` copies just the prompt. The same prompt is in the project's `docs/oaken/linear-setup.md`.

**Statuses** (your team → **Settings → Workflow**), in this order:

| Status | Type | Module |
|---|---|---|
| Backlog | backlog | core |
| Todo | unstarted | core |
| Design Needed | unstarted | `design-lane` |
| Design Review | started | `design-lane` |
| Design Approved | unstarted | `design-lane` |
| Dev Ready | unstarted | core |
| In Progress | started | core |
| Dev Complete | started | core |
| In Review | started | core |
| Done | completed | core |
| Canceled, Duplicate | canceled | core |

The statuses are team-wide, so they only need to exist once per Linear team. New projects in the same team reuse them.

**Labels:** `needs-design`, `design-exempt` (design lane); `needs-e2e`, `e2e-exempt`, `e2e`, `e2e-complete` (e2e lane).

**Issue description template:** in `docs/oaken/linear-delivery.md`. Each issue needs Requirements and Acceptance before it can reach Dev Ready.

---

## 6. Day to day: which agent role to run

| Situation | Role | Doc |
|---|---|---|
| Scheduled run with no ticket | PM, UI, Developer, or Test Engineer | `docs/oaken/agents/<role>.md` |
| You give an agent a Linear ticket ID, URL, or branch | Developer | `docs/oaken/agents/dev.md` + `docs/oaken/linear-delivery.md` |
| Ticket is in **Design Needed** | UI | `docs/oaken/agents/ui.md` |
| Ticket is labeled `e2e` or titled `E2E:` | Test Engineer | `docs/oaken/agents/test-engineer.md` |
| Question or exploration only | any, read-only | no PRs unless asked |

Only a human moves a ticket from **Design Review** to **Design Approved**, and only a human promotes `uat` to `main`.

### Where to put project rules

- **Product facts and rules:** `AGENTS.md`, in **Product** and **Project hard rules** (numbered `P1`, `P2`, …). Updates never touch them. Oaken rules are numbered `O1`, `O2`, … inside the managed block.
- **Topic docs specific to this product:** anywhere in `docs/` outside `docs/oaken/`.
- **Project-specific Cursor rules:** any `.cursor/rules/*.mdc` file not named `oaken-*`.
- **A rule every Oaken project should follow:** change the standards instead ([section 8](#8-change-the-standards-themselves)).

---

## 7. Update a project to the latest standards

1. Branch from the integration branch:

   ```bash
   git checkout uat && git pull && git checkout -b chore/oaken-standards-update
   ```

2. Sync to the latest version, or a specific one:

   ```bash
   pnpm dlx @oakendigital/standards@latest sync
   pnpm dlx @oakendigital/standards@0.4.0 sync   # a specific version
   ```

   Sync updates managed files and blocks, records the new version in `.oaken/lock.json`, and prints what changed since the old version. If someone edited a managed file or block by hand, sync stops and lists them. Move that edit into a project-owned section, or rerun with `--force` to discard it. `--dry-run` shows the plan without writing. Sync won't downgrade a project unless you pass `--force`.

3. Read the diff, then open a PR into the integration branch. Paste the printed "What changed" notes into the PR body.

CI's `oaken-check` always runs the exact version in `.oaken/lock.json`, so a project stays green until someone merges an update.

### Change modules

```bash
pnpm dlx @oakendigital/standards add e2e-lane           # turn a module on (asks for required settings)
pnpm dlx @oakendigital/standards add release-trunk      # swaps out release-uat (one release module at a time)
```

To turn a module off, remove it from `modules` in `oaken.config.json` and run `sync`. Its managed files are deleted and its blocks removed from `AGENTS.md`. A file you edited by hand is kept and no longer managed; scaffolds are always kept.

### Check a project

```bash
pnpm dlx @oakendigital/standards check     # same check CI runs
pnpm dlx @oakendigital/standards doctor    # tools, config, lockfile, missing .env.local keys
```

---

## 8. Change the standards themselves

1. Clone `OakenDigital/oaken-standards`, run `pnpm install`, and branch.
2. Edit the module under `modules/<module>/`. `docs/authoring.md` is the contract: manifest fields, file classes, template variables, helpers, block IDs, and writing rules.
3. Update the golden output: `pnpm test -u`, then review the diff in `test/__golden__/`. It shows exactly how generated files change for three sample projects. The tests also fail on broken links, unparseable scripts or YAML, and template leftovers.
4. Try it on a real project without committing:

   ```bash
   pnpm build
   node dist/cli.js sync --dry-run --cwd ../some-project
   ```

5. Add a `## <next version>` section to `CHANGELOG.md` describing the rule change in plain words. Sync prints that text into every project's update PR.
6. Open a PR; CI runs `pnpm verify`. After merge, release:

   ```bash
   pnpm version minor            # patch: wording; minor: new rule or module; major: process change
   git push --follow-tags        # the Publish workflow checks the tag and CHANGELOG, then publishes
   ```

7. Roll out with [section 7](#7-update-a-project-to-the-latest-standards) in each project.

---

## 9. Troubleshooting

| Problem | Fix |
|---|---|
| `pnpm dlx @oakendigital/standards` returns 401 or 404 | Run `gh auth refresh -s read:packages`, re-export `NODE_AUTH_TOKEN`, and check `~/.npmrc` has the `@oakendigital` registry line. `setup-machine` checks all three |
| `oaken-check` fails in CI with 401, 403, or 404 | The package is still private and the repo has no read access. Make the package public once ([0. One-time setup](#0-one-time-setup-for-oaken-digital)), or add the repo under **Package settings → Manage Actions access** |
| `oaken-check` fails with drift | Someone edited a managed file or block, or `oaken.config.json` changed without a sync. Run `sync` locally, move project content outside the blocks, commit |
| `check` says the project is pinned to another version | Run the version it names: `pnpm dlx @oakendigital/standards@<version> check` |
| Sync stops with "changed by hand" | Move the edit into a project-owned section or doc, then sync. `--force` discards the edit |
| An agent says Linear is not reachable | Connect Linear MCP for that tool, or set `LINEAR_API_KEY` (a cloud agent secret for cloud agents). See `docs/oaken/linear-access.md` |
| `linear-setup` can't create statuses | The key needs workspace admin rights, or create them by hand in team settings; the command lists which |
| Cloud agent can't find a rule you set on your laptop | Files on your laptop (`~/.cursor/skills`, `~/.claude`) don't reach cloud agents; Cursor User Rules do. Put project rules in `AGENTS.md` |
| Cloud agent fails on `supabase start` | Docker isn't running in the VM. Check that `cloud.services` in `oaken.config.json` includes `docker`, then sync to regenerate `scripts/oaken/agent-setup.sh` |
| Cloud agent opened a PR into `main` | Check the dashboard's default branch for that agent and that the cron prompt is current. The `require-uat-into-main` check blocks the merge |
| `require-uat-into-main` fails on a feature → `uat` PR | Usually a stacked-PR quirk. Avoid stacking feature work on an open `uat` → `main` PR. The check only needs to pass on PRs into `main` |
| `uat` → `main` PR shows conflicts every time | `main` was updated with squash merges. Switch the `main` ruleset to merge commits, then run `scripts/oaken/create-uat-release-branch.sh --push --open-pr` once |
| Agent picked a Design Needed ticket as Developer | Check the ticket's labels and status; Developers only pick **Dev Ready** |
