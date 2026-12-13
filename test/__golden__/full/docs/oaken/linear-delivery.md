# Linear delivery — Ledgerly

How a Developer takes a **Dev Ready** issue to **Done**. Linear commands below show the Linear MCP tool first and the `node scripts/oaken/linear.mjs` fallback second ([linear-access.md](linear-access.md)).

If the issue is labeled `needs-design`, **Dev Ready** means a human already set **Design Approved** and the issue links the Figma frames. Build from those frames ([design-lane.md](design-lane.md)). Never pick **Design Needed**, **Design Review**, or **Design Approved**.

## 1. Read the issue

`get_issue` (MCP) or `node scripts/oaken/linear.mjs issue EXM-123`. Capture:

- Requirements and Acceptance
- Parent epic
- `gitBranchName` — use it; do not rename without asking
- Figma page and frame links when `needs-design`

Move the issue to **In Progress**: `save_issue` with the new state, or `node scripts/oaken/linear.mjs move EXM-123 "In Progress"`.

## 2. Branch

```bash
git fetch origin
git checkout uat
git pull origin uat
git checkout -b <gitBranchName>   # or check out and update the existing branch
```

## 3. Implement

- Meet the Acceptance; avoid drive-by refactors.
- Follow [AGENTS.md](../../AGENTS.md) hard rules, [stack.md](stack.md), [forms.md](forms.md), and [product-copy.md](product-copy.md).
- Schema and RLS changes go in `supabase/migrations/` with clear names. Deploys do not apply migrations; see [supabase.md](supabase.md) and call it out in the PR body.
- Report unexpected failures to Sentry; never swallow bugs in an empty `catch` ([sentry.md](sentry.md)).
- API route changes update `docs/api/` and the **Acme Ledger API** Postman collection in the same PR ([postman.md](postman.md#keeping-repo-and-postman-in-sync)).
- Unfinished user-visible work merges behind a Statsig gate so `uat` stays releasable ([statsig.md](statsig.md)).
- If the feature has `needs-e2e`, add stable `data-testid` selectors. Do not write Playwright ([e2e.md](e2e.md)).

## 4. Test

- Add or update unit tests for changed behavior.
- Run `pnpm test:coverage`; keep coverage at or above 80%.

## 5. Verify

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## 6. Docs

Update docs that describe changed behavior (`README.md`, `docs/**`, project sections of `AGENTS.md`). When a feature ships, update `docs/owners-manual/`.

## 7. Pull request

```bash
git push -u origin HEAD
gh pr create --base uat --title "EXM-123: <short summary>" --body "Fixes EXM-123 …"
```

Cloud agents: set `base_branch: "uat"` and ignore any default that points elsewhere.

- **Title:** `EXM-123: <short summary>`
- **Body:** summary, test plan (commands run), docs touched, Linear link (`Fixes EXM-123`)
- Move the issue to **Dev Complete** when the branch is pushed, then **In Review** when the PR is open.
- Put the PR URL on the issue: attach it via `save_issue` links or `save_comment` (MCP), or `node scripts/oaken/linear.mjs link EXM-123 <pr-url>`.

After the PR merges and the work is accepted, the issue moves to **Done**. Production is a separate `uat` → `main` promote by a human ([release.md](release.md)).

## Issue template

Use this for every new issue:

```markdown
## Goal
…

## Requirements
- …
- Docs: link to the relevant docs/ page

## Acceptance
- [ ] …
- [ ] Unit tests cover the new behavior
- [ ] pnpm lint, pnpm typecheck, pnpm test, pnpm build pass
- [ ] Label: `needs-design` or `design-exempt` (PM, before leaving Todo)
- [ ] Label: `needs-e2e` or `e2e-exempt` (PM, at Dev Ready groom)
- [ ] Statsig: gate / experiment / rollout / N/A + reason

## Non-goals
…
```

## Branch names

Prefer Linear's `gitBranchName`. Cloud agents without an assigned branch may use their own prefix (for example `cursor/…`); the PR must still link the issue.
