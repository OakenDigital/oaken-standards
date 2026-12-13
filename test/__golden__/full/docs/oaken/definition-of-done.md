# Definition of ready and done — Ledgerly

## Definition of ready

Do not start implementation until all of these are true:

1. **Requirements are written**, in the Linear issue and, for anything bigger than a small fix, in `docs/` (or the owner's manual when extending a shipped feature).
1. **The issue is in project Acme Ledger** with Acceptance criteria, links to the relevant docs, and the suggested branch name.
1. **Non-goals are noted**, so the PR stays focused.
1. **Design is approved or exempt.** `needs-design` issues have Figma links and a human-set **Design Approved**.

If the requirements are incomplete, the work is to finish the docs and the issue, not to code.

## Definition of done

| Gate | Requirement |
|---|---|
| **PR** | Merged into `uat` through a pull request. No direct pushes. |
| **Linear** | PR linked on the issue; Acceptance checked off; state **Done**. |
| **Tests** | Unit tests cover new behavior; coverage ≥ 80%; CI green. Playwright follows in an `E2E:` child when the feature has `needs-e2e`. |
| **Verify** | `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` pass. |
| **Docs** | Docs that describe the behavior are updated. If the build differs from the design doc, the design doc is updated. |
| **Owner's manual** | `docs/owners-manual/` explains how a shipped feature works for operators and developers. |
| **API** | `docs/api/` and the Postman **Acme Ledger API** collection match the routes. |
| **Migrations** | Production migrations are applied after release ([supabase.md](supabase.md)). |

## Documentation tiers

| Tier | Where | When |
|---|---|---|
| Requirements and design | `docs/*.md`, Linear issue | Before implementation |
| Process | `docs/oaken/` (managed) | Changed only through Oaken Standards |
| Owner's manual | `docs/owners-manual/` | When a feature ships |
| API | `docs/api/` + Postman | With every API change |
| Code comments | In code | Only for constraints the code cannot show |
