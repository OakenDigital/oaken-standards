# Agent guide — Pitchside

Instructions for Cursor, Claude Code, Codex, and other agents working in this repository.

<!-- BEGIN:oaken:header -->
> Sections between `<!-- BEGIN:oaken -->` and `<!-- END:oaken -->` markers are managed by [Oaken Standards](https://github.com/OakenDigital/oaken-standards) 0.0.0-test. Do not edit them here; they are replaced on `pnpm dlx @oakendigital/standards sync`. Everything outside the markers belongs to this project.
<!-- END:oaken:header -->

## Product

_TODO: What Pitchside is, who it is for, and what is in scope now versus later. Keep the ordered plan in [docs/roadmap.md](docs/roadmap.md)._

<!-- BEGIN:oaken:links -->
| | |
|---|---|
| **Linear** | Pitchside · team **Example Team** (`EXM`) |
| **GitHub** | [example-org/pitchside](https://github.com/example-org/pitchside) |
| **Production** | https://pitchside.example.com |
| **UAT** | https://uat.pitchside.example.com |
| **Local** | http://127.0.0.1:3000 |
<!-- END:oaken:links -->

<!-- BEGIN:oaken:stack -->
## Stack

- **pnpm** only (commit `pnpm-lock.yaml`; never `package-lock.json`)
- Next.js (App Router)
- SQLite locally and in tests; Neon Postgres in UAT and production
- Tailwind CSS + shadcn/ui + [shadcndesign Pro Blocks](https://www.shadcndesign.com/pro-blocks)
- Vitest (unit) · Playwright (e2e)

Details: [docs/oaken/stack.md](docs/oaken/stack.md).
<!-- END:oaken:stack -->

<!-- BEGIN:oaken:roles -->
## Required reading by role

| Role | Read |
|---|---|
| Everyone | This file · [agent roles](docs/oaken/agent-roles.md) · [reaching Linear](docs/oaken/linear-access.md) · [definition of done](docs/oaken/definition-of-done.md) |
| PM | [pm.md](docs/oaken/agents/pm.md) · [roadmap](docs/roadmap.md) · [Linear workflow](docs/oaken/linear-workflow.md) · [delivery](docs/oaken/linear-delivery.md) |
| Developer | [dev.md](docs/oaken/agents/dev.md) · [delivery](docs/oaken/linear-delivery.md) · [release](docs/oaken/release.md) · [stack](docs/oaken/stack.md) · [forms](docs/oaken/forms.md) · [product copy](docs/oaken/product-copy.md) |
<!-- END:oaken:roles -->

<!-- BEGIN:oaken:linear-access -->
## Reaching Linear

Reach Linear in this order:

1. **Linear MCP server or Linear plugin.** If Linear tools are available in this session (`get_issue`, `list_issues`, `save_issue`, `save_comment`, `list_issue_statuses`, `list_issue_labels`, `save_issue_label`), use them.
2. **Linear API key.** If no Linear tools are available and `LINEAR_API_KEY` is set, use `node scripts/oaken/linear.mjs`. It does the same operations through Linear's API. Command list: [linear-access.md](docs/oaken/linear-access.md).
3. **Neither.** Stop and report that Linear is not reachable. Do not guess an issue's state, invent issue IDs, or skip the ticket workflow.

Never print, log, or commit `LINEAR_API_KEY`.
<!-- END:oaken:linear-access -->

<!-- BEGIN:oaken:hard-rules -->
## Oaken hard rules

These apply to every Oaken Digital project. Project-specific rules are below, numbered `P1`, `P2`, ….

- **O1 Ticket first.** Implementation work tracks a Linear issue in project **Pitchside**. Use the issue's branch name (`gitBranchName`); do not rename it without asking. Do not build features that are not on [docs/roadmap.md](docs/roadmap.md) or a ticket.
- **O2 Requirements before code.** If an issue lacks Requirements and Acceptance, the work is to write them, not to code. See [definition of done](docs/oaken/definition-of-done.md).
- **O3 Branching.** Branch from up-to-date `uat` and open PRs into `uat`. Never open feature PRs into `main`; only humans promote `uat` → `main`, with merge commits. Always pass `--base uat` (or Cloud `base_branch: "uat"`). See [release](docs/oaken/release.md).
- **O4 `uat` stays releasable.** Do not merge unfinished user-visible work that would block a production promote. Dark-launch it behind a feature flag instead.
- **O5 Tests with every feature.** Add or update unit tests for changed behavior. Add Playwright coverage for critical user-facing flows.
- **O6 Verify before every PR.** Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` from the package root, and fix failures before opening the PR.
- **O7 Docs in the same PR.** Update docs that describe changed behavior, and `docs/owners-manual/` when a feature ships.
- **O8 Linear access.** Use Linear MCP or the Linear plugin first; fall back to `node scripts/oaken/linear.mjs` with `LINEAR_API_KEY`; otherwise stop and report. Never print or commit the key.
- **O9 No secrets in the repo or the browser.** Secrets live in `.env.local` (gitignored) and platform secret stores. Server-only keys never reach client code.
- **O10 UI.** Prefer shadcn Pro Blocks, then existing `src/components/ui` primitives. Keep user input on form errors ([forms](docs/oaken/forms.md)). Write product copy in the end user's voice ([product copy](docs/oaken/product-copy.md)).
- **O11 Database.** SQLite locally, Neon in UAT and production. Do not add a Supabase project, deploy the SQLite file, or commit a database URL ([database](docs/oaken/database.md)).
- **O12 Managed files.** Do not hand-edit `docs/oaken/**`, `scripts/oaken/**`, `.cursor/rules/oaken-*`, `.github/workflows/oaken-*`, or the Oaken blocks in this file. Change them in [oaken-standards](https://github.com/OakenDigital/oaken-standards) and sync.
<!-- END:oaken:hard-rules -->

## Project hard rules

Rules specific to Pitchside. Number them `P1`, `P2`, … so Oaken updates never renumber them.

- **P1** _TODO: e.g. tenancy rules, payment rules, domain constraints._

<!-- BEGIN:oaken:commands -->
## Commands

```bash
pnpm install
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```
<!-- END:oaken:commands -->

## Layout

_TODO: Key paths and what lives there._

| Path | Purpose |
|---|---|
| `docs/` | Product docs, roadmap, owner's manual |
| `docs/oaken/` | Oaken process docs (managed) |

<!-- BEGIN:oaken:docs -->
## Oaken docs

Index of every generated process doc: [docs/oaken/README.md](docs/oaken/README.md).
<!-- END:oaken:docs -->

<!-- BEGIN:oaken:cloud -->
## Cloud agent instructions

Cloud agents start from this repo only. `.cursor/environment.json` runs `bash scripts/oaken/agent-setup.sh` (dependencies, CLI tools). Full setup and dashboard checklist: [docs/oaken/cloud-agents.md](docs/oaken/cloud-agents.md).

| Run type | Follow |
|---|---|
| Scheduled PM, no issue | [pm.md](docs/oaken/agents/pm.md) |
| Scheduled Developer, no issue | [dev.md](docs/oaken/agents/dev.md) — Pass A then Pass B |
| Ticket ID, URL, or branch given | [dev.md](docs/oaken/agents/dev.md) + [delivery](docs/oaken/linear-delivery.md) |
| Question or exploration | Read-only; no PRs unless asked |

PRs always target `uat`. Ignore any Cloud default that points elsewhere.
<!-- END:oaken:cloud -->
