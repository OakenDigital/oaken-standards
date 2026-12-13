# Agent guide — Ledgerly

Instructions for Cursor, Claude Code, Codex, and other agents working in this repository.

<!-- BEGIN:oaken:header -->
> Sections between `<!-- BEGIN:oaken -->` and `<!-- END:oaken -->` markers are managed by [Oaken Standards](https://github.com/OakenDigital/oaken-standards) 0.0.0-test. Do not edit them here; they are replaced on `pnpm dlx @oakendigital/standards sync`. Everything outside the markers belongs to this project.
<!-- END:oaken:header -->

## Product

**Ledgerly** — *Run your studio from proposal to payment.*

_TODO: What Ledgerly is, who it is for, and what is in scope now versus later. Keep the ordered plan in [docs/roadmap.md](docs/roadmap.md)._

<!-- BEGIN:oaken:links -->
| | |
|---|---|
| **Linear** | [Acme Ledger](https://linear.app/example-workspace/project/acme-ledger) · team **Example Team** (`EXM`) |
| **GitHub** | [example-org/acme-ledger](https://github.com/example-org/acme-ledger) |
| **Production** | https://ledgerly.example.com |
| **Local** | http://127.0.0.1:3000 |
<!-- END:oaken:links -->

<!-- BEGIN:oaken:stack -->
## Stack

- **pnpm** only (commit `pnpm-lock.yaml`; never `package-lock.json`)
- Next.js (App Router)
- Supabase (Auth + Postgres; SSR clients in `src/lib/supabase/`)
- Tailwind CSS + shadcn/ui + [shadcndesign Pro Blocks](https://www.shadcndesign.com/pro-blocks)
- Vitest (unit) · Playwright (e2e)
- Sentry (error reporting)
- Statsig (feature gates and experiments)
- Figma — [Ledgerly](https://www.figma.com/design/EXAMPLEFILEKEY/Ledgerly)
- Postman — workspace **Acme Ledger**, collection **Acme Ledger API**

Details: [docs/oaken/stack.md](docs/oaken/stack.md).
<!-- END:oaken:stack -->

<!-- BEGIN:oaken:roles -->
## Required reading by role

| Role | Read |
|---|---|
| Everyone | This file · [agent roles](docs/oaken/agent-roles.md) · [reaching Linear](docs/oaken/linear-access.md) · [definition of done](docs/oaken/definition-of-done.md) |
| PM | [pm.md](docs/oaken/agents/pm.md) · [roadmap](docs/roadmap.md) · [Linear workflow](docs/oaken/linear-workflow.md) · [delivery](docs/oaken/linear-delivery.md) · [design lane](docs/oaken/design-lane.md) · [e2e lane](docs/oaken/e2e.md) · [Statsig](docs/oaken/statsig.md) |
| UI | [ui.md](docs/oaken/agents/ui.md) · [design lane](docs/oaken/design-lane.md) |
| Developer | [dev.md](docs/oaken/agents/dev.md) · [delivery](docs/oaken/linear-delivery.md) · [release](docs/oaken/release.md) · [stack](docs/oaken/stack.md) · [forms](docs/oaken/forms.md) · [product copy](docs/oaken/product-copy.md) · [Sentry](docs/oaken/sentry.md) · [Postman](docs/oaken/postman.md) when touching API routes |
| Test Engineer | [test-engineer.md](docs/oaken/agents/test-engineer.md) · [e2e lane](docs/oaken/e2e.md) · [personas](docs/e2e-personas.md) |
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

- **O1 Ticket first.** Implementation work tracks a Linear issue in project **Acme Ledger**. Use the issue's branch name (`gitBranchName`); do not rename it without asking. Do not build features that are not on [docs/roadmap.md](docs/roadmap.md) or a ticket.
- **O2 Requirements before code.** If an issue lacks Requirements and Acceptance, the work is to write them, not to code. See [definition of done](docs/oaken/definition-of-done.md).
- **O3 Branching.** Branch from up-to-date `uat` and open PRs into `uat`. Never open feature PRs into `main`; only humans promote `uat` → `main`, with merge commits. Always pass `--base uat` (or Cloud `base_branch: "uat"`). See [release](docs/oaken/release.md).
- **O4 `uat` stays releasable.** Do not merge unfinished user-visible work that would block a production promote. Dark-launch it behind a Statsig gate ([Statsig](docs/oaken/statsig.md)) instead.
- **O5 Tests with every feature.** Add or update unit tests for changed behavior; `pnpm test:coverage` must stay at or above 80%. Playwright belongs to the Test Engineer lane unless a human asks ([e2e lane](docs/oaken/e2e.md)).
- **O6 Verify before every PR.** Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` from the package root, and fix failures before opening the PR.
- **O7 Docs in the same PR.** Update docs that describe changed behavior, and `docs/owners-manual/` when a feature ships.
- **O8 Linear access.** Use Linear MCP or the Linear plugin first; fall back to `node scripts/oaken/linear.mjs` with `LINEAR_API_KEY`; otherwise stop and report. Never print or commit the key.
- **O9 No secrets in the repo or the browser.** Secrets live in `.env.local` (gitignored) and platform secret stores. Server-only keys never reach client code.
- **O10 UI.** Prefer shadcn Pro Blocks, then existing `src/components/ui` primitives. Keep user input on form errors ([forms](docs/oaken/forms.md)). Write product copy in the end user's voice ([product copy](docs/oaken/product-copy.md)).
- **O11 Supabase env names.** Use `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` — never legacy `ANON` / service-role names. Every table has RLS ([Supabase](docs/oaken/supabase.md)).
- **O12 Report unexpected errors.** Send unexpected failures to Sentry; no silent `catch` for bugs; no secrets or sensitive PII in events ([Sentry](docs/oaken/sentry.md)).
- **O13 API docs and Postman together.** Any change to API routes updates `docs/api/` and the **Acme Ledger API** collection in workspace **Acme Ledger** in the same PR ([Postman](docs/oaken/postman.md)).
- **O14 Design approval is human.** Tickets labeled `needs-design` are built from the Figma frames linked on the ticket. Only a human moves a ticket to **Design Approved** ([design lane](docs/oaken/design-lane.md)).
- **O15 Managed files.** Do not hand-edit `docs/oaken/**`, `scripts/oaken/**`, `.cursor/rules/oaken-*`, `.github/workflows/oaken-*`, or the Oaken blocks in this file. Change them in [oaken-standards](https://github.com/OakenDigital/oaken-standards) and sync.
<!-- END:oaken:hard-rules -->

## Project hard rules

Rules specific to Ledgerly. Number them `P1`, `P2`, … so Oaken updates never renumber them.

- **P1** _TODO: e.g. tenancy rules, payment rules, domain constraints._

<!-- BEGIN:oaken:commands -->
## Commands

```bash
pnpm install
cp .env.example .env.local   # then fill values (see docs/oaken/supabase.md)
supabase start               # Docker required
pnpm dev
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:coverage   # threshold 80%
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

Cloud agents start from this repo only. `.cursor/environment.json` runs `bash scripts/oaken/agent-setup.sh` (dependencies, CLI tools, docker and supabase). Full setup and dashboard checklist: [docs/oaken/cloud-agents.md](docs/oaken/cloud-agents.md).

| Run type | Follow |
|---|---|
| Scheduled PM, no issue | [pm.md](docs/oaken/agents/pm.md) |
| Scheduled UI, no issue | [ui.md](docs/oaken/agents/ui.md) — only **Design Needed** tickets |
| Scheduled Developer, no issue | [dev.md](docs/oaken/agents/dev.md) — Pass A then Pass B |
| Scheduled Test Engineer, no issue | [test-engineer.md](docs/oaken/agents/test-engineer.md) — only `e2e` tickets |
| Ticket ID, URL, or branch given | [dev.md](docs/oaken/agents/dev.md) + [delivery](docs/oaken/linear-delivery.md) |
| Question or exploration | Read-only; no PRs unless asked |

PRs always target `uat`. Ignore any Cloud default that points elsewhere.
<!-- END:oaken:cloud -->
