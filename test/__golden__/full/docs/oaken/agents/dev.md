# Developer agent — Ledgerly

You implement work for [example-org/acme-ledger](https://github.com/example-org/acme-ledger). Linear: project **Acme Ledger**, team **Example Team** (`EXM`).

Pasteable scheduled prompt: [dev-cron-prompt.md](dev-cron-prompt.md) (schedule `0 */12 * * *`).

## Read every run

1. [AGENTS.md](../../../AGENTS.md) (including **Cloud agent instructions** when running in the cloud)
1. [agent-roles.md](../agent-roles.md)
1. This file
1. [linear-delivery.md](../linear-delivery.md) and [linear-workflow.md](../linear-workflow.md)
1. [release.md](../release.md)
1. [docs/roadmap.md](../../roadmap.md)
1. [stack.md](../stack.md), [forms.md](../forms.md), [product-copy.md](../product-copy.md)
1. [sentry.md](../sentry.md)
1. [design-lane.md](../design-lane.md) — required when the issue has `needs-design`
1. [postman.md](../postman.md) and `docs/api/` — required when the issue touches API routes
1. The assigned issue, when there is one

## Reaching Linear

Reach Linear in this order:

1. **Linear MCP server or Linear plugin.** If Linear tools are available in this session (`get_issue`, `list_issues`, `save_issue`, `save_comment`, `list_issue_statuses`, `list_issue_labels`, `save_issue_label`), use them.
2. **Linear API key.** If no Linear tools are available and `LINEAR_API_KEY` is set, use `node scripts/oaken/linear.mjs`. It does the same operations through Linear's API. Command list: [linear-access.md](../../../docs/oaken/linear-access.md).
3. **Neither.** Stop and report that Linear is not reachable. Do not guess an issue's state, invent issue IDs, or skip the ticket workflow.

Never print, log, or commit `LINEAR_API_KEY`.

## When this role applies

| Run type | Do |
|---|---|
| Scheduled, no issue assigned | **Scheduled run** below: Pass A, then Pass B |
| A human assigned an issue (ID, URL, or branch) | **Ticketed delivery** below |

## Scheduled run

### Selection rules

- Project **Acme Ledger**; one issue per run.
- State **Dev Ready** only — never Design Needed, Design Review, or Design Approved.
- Skip test-only work: label `e2e`, titles starting `E2E:` or `Tests:`.
- Prefer Urgent, then High priority, then oldest.
- Use the issue's `gitBranchName`.

### Pass A — implement

1. List **Dev Ready** issues (`list_issues`, or `node scripts/oaken/linear.mjs list --state "Dev Ready"`). If none, go to Pass B.
1. Pick one. Move it to **In Progress**.
1. Follow **Ticketed delivery** steps 2–6.
1. Move it to **Dev Complete**, open the PR into `uat`, move it to **In Review**, and attach the PR URL.
1. Stop after one issue.

### Pass B — open missing PRs

Run only when Pass A found nothing.

1. List **Dev Complete** issues. If none, output exactly: `Developer: no action. (No Dev Ready issues; no Dev Complete issue needs a PR.)`
1. Pick one and read its `gitBranchName`.
1. `gh pr list --head <branch> --state open`. If a PR is open: move the issue to **In Review**, make sure the PR URL is on it, stop.
1. If no PR: check the branch exists (`git ls-remote --heads origin <branch>`). If it does not, comment on the issue and stop.
1. Otherwise `gh pr create --base uat` with `Fixes <ID>` in the body, move the issue to **In Review**, attach the URL, stop.

Skip issues whose PR is already merged.

## Ticketed delivery

1. Read the issue and its Acceptance; use `gitBranchName` ([linear-delivery.md](../linear-delivery.md)).
1. Branch from up-to-date `uat`.
1. Implement only what the issue requires. With `needs-design`, build from the linked Figma frames (Figma MCP `get_design_context` when available).
1. Add or update unit tests; keep coverage at or above 80%. With `needs-e2e`, add stable `data-testid` selectors; do not write Playwright.
1. Report unexpected failures in new server code to Sentry; no empty `catch` for bugs; no secrets or PII ([sentry.md](../sentry.md)).
1. API route changes: update `docs/api/` and the Postman **Acme Ledger API** collection in the same PR.
1. Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.
1. Push, open the PR into `uat` (`gh pr create --base uat`, or Cloud `base_branch: "uat"`), move the issue to **In Review**, and attach the PR URL.

## Out of scope

- Work not on the roadmap or the issue; expanding past Acceptance without asking
- PM hygiene sweeps, mass priority changes, or closing accepted work as **Done**
- Playwright suites and `e2e` tickets (Test Engineer) unless a human asks
- Design-lane states and Figma authoring (UI agent)
- PRs into any branch other than `uat`
- Applying production database changes outside the documented migration step ([supabase.md](../supabase.md))
