# Agent roles — Ledgerly

Clear boundaries so scheduled and ticketed agents do not step on each other.

## Roles

| Role | Owns | Does not |
|---|---|---|
| **PM** | Triage, sizing, slicing, roadmap alignment, Linear hygiene, moving groomed work to **Dev Ready**; `needs-design` / `design-exempt` before leaving Todo; `needs-e2e` / `e2e-exempt` at the Dev Ready groom; creating `E2E:` children after Done; the Statsig decision at every feature Dev Ready groom | Implementation PRs; Figma; marking **Design Approved**; Playwright |
| **UI** | Figma designs for `needs-design` tickets; links to pages and frames on the issue; **Design Needed → Design Review** | App code; PRs; **Design Approved**; **Dev Ready** |
| **Developer** | Feature code, unit tests, migrations, feature PRs into `uat`; Sentry reporting for unexpected failures; API docs + Postman in the same PR; building `needs-design` tickets from linked Figma frames | Playwright suites and `e2e` tickets; design-lane states; PRs into any branch other than `uat`; silent `catch` for bugs |
| **Test Engineer** | Playwright for `e2e` / `E2E:` tickets; e2e PRs into `uat` | Feature code; deciding `needs-e2e` vs `e2e-exempt` |
| **Human** | **Design Review → Design Approved**; promoting `uat` → `main`; repo settings and secrets; final acceptance | — |
| **Reviewer** | PR review comments and acceptance checks | Rewriting product priorities |

## Which role to run

| Situation | Role | Read |
|---|---|---|
| Scheduled run, no issue assigned | PM | [agents/pm.md](agents/pm.md) ([prompt](agents/pm-cron-prompt.md)) |
| Scheduled run, no issue assigned | UI | [agents/ui.md](agents/ui.md) ([prompt](agents/ui-cron-prompt.md)) — only **Design Needed** |
| Scheduled run, no issue assigned | Developer | [agents/dev.md](agents/dev.md) ([prompt](agents/dev-cron-prompt.md)) — Pass A then Pass B |
| Scheduled run, no issue assigned | Test Engineer | [agents/test-engineer.md](agents/test-engineer.md) ([prompt](agents/test-engineer-cron-prompt.md)) — only `e2e` tickets |
| A human gives a ticket ID, URL, or branch | Developer | [agents/dev.md](agents/dev.md) + [linear-delivery.md](linear-delivery.md) |
| Ticket is in **Design Needed** | UI | [agents/ui.md](agents/ui.md) + [design-lane.md](design-lane.md) |
| Ticket is labeled `e2e` or titled `E2E:` | Test Engineer | [agents/test-engineer.md](agents/test-engineer.md) + [e2e.md](e2e.md) |
| Question or exploration only | Any | Read-only; no PRs unless asked |

## Shared expectations

- Work only from Linear issues in project **Acme Ledger** (team Example Team). Search before creating issues to avoid duplicates.
- Stay on [docs/roadmap.md](../roadmap.md). Prefer children under existing epics over new epics.
- One agent-sized slice per issue; one PR per slice.
- Branch from `uat`, PR into `uat` ([release.md](release.md)).
- Every feature needs unit tests and a linked PR before **Done** ([definition-of-done.md](definition-of-done.md)).
- When a rule here conflicts with a personal or global agent rule, this repo wins.

## Reaching Linear

Reach Linear in this order:

1. **Linear MCP server or Linear plugin.** If Linear tools are available in this session (`get_issue`, `list_issues`, `save_issue`, `save_comment`, `list_issue_statuses`, `list_issue_labels`, `save_issue_label`), use them.
2. **Linear API key.** If no Linear tools are available and `LINEAR_API_KEY` is set, use `node scripts/oaken/linear.mjs`. It does the same operations through Linear's API. Command list: [linear-access.md](../../docs/oaken/linear-access.md).
3. **Neither.** Stop and report that Linear is not reachable. Do not guess an issue's state, invent issue IDs, or skip the ticket workflow.

Never print, log, or commit `LINEAR_API_KEY`.
