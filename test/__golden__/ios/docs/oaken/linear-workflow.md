# Linear workflow — Trail Notes

Team **Example Team** (`EXM`) · project [Trail Notes](https://linear.app/example-workspace/project/trail-notes)

## Issue states

| State | Type | Meaning |
|---|---|---|
| **Backlog** | backlog | Idea; not ready to build |
| **Todo** | unstarted | Accepted; not yet groomed for an agent |
| **Design Needed** | unstarted | needs-design; queued for the UI agent |
| **Design Review** | started | Figma posted; waiting on a human |
| **Design Approved** | unstarted | Human approved; queued for the PM Dev Ready groom |
| **Dev Ready** | unstarted | Requirements and acceptance are buildable; Developer may pick it up |
| **In Progress** | started | Someone or an agent is building it |
| **Dev Complete** | started | Implementation pushed; PR not yet open |
| **In Review** | started | PR open; waiting on review and CI |
| **Done** | completed | Merged and accepted |
| **Canceled** | canceled | Not doing |
| **Duplicate** | canceled | Duplicate of another issue |

Statuses are team-wide. If any are missing, follow [linear-setup.md](linear-setup.md).

## Who moves what

| Actor | Transitions |
|---|---|
| **PM** | Backlog → Todo. Features: apply `needs-design` or `design-exempt` before leaving Todo; `needs-design` → **Design Needed**. After **Design Approved**, groom → **Dev Ready**. `design-exempt` work goes straight to the Dev Ready groom.  |
| **UI agent** | **Design Needed** → (Figma + links on the issue) → **Design Review**. Stops there. |
| **Human** | **Design Review → Design Approved** only. Agents must not. |
| **Developer** | **Dev Ready** → **In Progress** → **Dev Complete** (pushed) → **In Review** (PR open) → **Done** after merge and acceptance. Never picks design-lane states. |
| **Reviewer** | May comment while **In Review**; does not skip acceptance. |

## Labels

| Label | Meaning |
|---|---|
| `needs-design` | Figma design required before Dev Ready |
| `design-exempt` | No Figma work needed |

### Design grooming (two passes)

1. **Design groom** (Todo → Design Needed): user-facing Requirements and enough Acceptance for a designer; apply `needs-design`.
2. **Dev groom** (Design Approved → Dev Ready): confirm Figma links cover the feature; record the Statsig decision ([statsig.md](statsig.md#pm-grooming)); tighten Acceptance; set **Dev Ready**.

Details: [design-lane.md](design-lane.md).

## Queueing work for agents

- The issue is in project **Trail Notes**, under the right epic when one exists.
- The description has **Requirements** and **Acceptance** (template in [linear-delivery.md](linear-delivery.md#issue-template)).
- Features carry `needs-design` or `design-exempt`. `needs-design` waits in **Design Needed** until a human sets **Design Approved**.
- Features have a recorded Statsig decision ([statsig.md](statsig.md#pm-grooming)).
- Set **Dev Ready** only when the slice is buildable in one PR.

## Avoiding duplicates

Before creating an issue, search the project: `list_issues` with a keyword query (Linear MCP), or `node scripts/oaken/linear.mjs list --limit 100` and scan titles. Also check [docs/roadmap.md](../roadmap.md).

## Priority

| Priority | Use for |
|---|---|
| Urgent | Production is broken or blocked |
| High | On the current roadmap critical path |
| Medium | Important, not on the critical path |
| Low | Later |
