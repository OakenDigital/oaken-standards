# Agent guide — Tiny Tool

Instructions for Cursor, Claude Code, Codex, and other agents working in this repository.

<!-- BEGIN:oaken:header -->
> Sections between `<!-- BEGIN:oaken -->` and `<!-- END:oaken -->` markers are managed by [Oaken Standards](https://github.com/OakenDigital/oaken-standards) 0.0.0-test. Do not edit them here; they are replaced on `pnpm dlx @oakendigital/standards sync`. Everything outside the markers belongs to this project.
<!-- END:oaken:header -->

## Product

_TODO: What Tiny Tool is, who it is for, and what is in scope now versus later. Keep the ordered plan in [docs/roadmap.md](docs/roadmap.md)._

<!-- BEGIN:oaken:links -->
| | |
|---|---|
| **Linear** | Tiny Tool · team **Example Team** (`EXM`) |
| **GitHub** | [example-org/tiny-tool](https://github.com/example-org/tiny-tool) |
| **Local** | http://127.0.0.1:3000 |
<!-- END:oaken:links -->

<!-- BEGIN:oaken:stack -->
## Stack

- _No stack module. List the stack in the project section below._
<!-- END:oaken:stack -->

<!-- BEGIN:oaken:roles -->
## Required reading by role

| Role | Read |
|---|---|
| Everyone | This file · [agent roles](docs/oaken/agent-roles.md) · [reaching Linear](docs/oaken/linear-access.md) · [definition of done](docs/oaken/definition-of-done.md) |
| PM | [pm.md](docs/oaken/agents/pm.md) · [roadmap](docs/roadmap.md) · [Linear workflow](docs/oaken/linear-workflow.md) · [delivery](docs/oaken/linear-delivery.md) |
| Developer | [dev.md](docs/oaken/agents/dev.md) · [delivery](docs/oaken/linear-delivery.md) · [release](docs/oaken/release.md) |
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

- **O1 Ticket first.** Implementation work tracks a Linear issue in project **Tiny Tool**. Use the issue's branch name (`gitBranchName`); do not rename it without asking. Do not build features that are not on [docs/roadmap.md](docs/roadmap.md) or a ticket.
- **O2 Requirements before code.** If an issue lacks Requirements and Acceptance, the work is to write them, not to code. See [definition of done](docs/oaken/definition-of-done.md).
- **O3 Branching.** Branch from up-to-date `main` and open PRs into it. Never push directly to `main`. See [release](docs/oaken/release.md).
- **O4 Tests with every feature.** Add or update unit tests for changed behavior. Add Playwright coverage for critical user-facing flows.
- **O5 Verify before every PR.** Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` from the package root, and fix failures before opening the PR.
- **O6 Docs in the same PR.** Update docs that describe changed behavior, and `docs/owners-manual/` when a feature ships.
- **O7 Linear access.** Use Linear MCP or the Linear plugin first; fall back to `node scripts/oaken/linear.mjs` with `LINEAR_API_KEY`; otherwise stop and report. Never print or commit the key.
- **O8 No secrets in the repo or the browser.** Secrets live in `.env.local` (gitignored) and platform secret stores. Server-only keys never reach client code.
- **O9 Managed files.** Do not hand-edit `docs/oaken/**`, `scripts/oaken/**`, `.cursor/rules/oaken-*`, `.github/workflows/oaken-*`, or the Oaken blocks in this file. Change them in [oaken-standards](https://github.com/OakenDigital/oaken-standards) and sync.
<!-- END:oaken:hard-rules -->

## Project hard rules

Rules specific to Tiny Tool. Number them `P1`, `P2`, … so Oaken updates never renumber them.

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
