# Linear workflow — Pitchside

Team **Example Team** (`EXM`) · project **Pitchside**

## Issue states

| State | Type | Meaning |
|---|---|---|
| **Backlog** | backlog | Idea; not ready to build |
| **Todo** | unstarted | Accepted; not yet groomed for an agent |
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
| **PM** | Backlog → Todo. Groom Todo → **Dev Ready** when Requirements and Acceptance are buildable.  |
| **Developer** | **Dev Ready** → **In Progress** → **Dev Complete** (pushed) → **In Review** (PR open) → **Done** after merge and acceptance. |
| **Reviewer** | May comment while **In Review**; does not skip acceptance. |

## Queueing work for agents

- The issue is in project **Pitchside**, under the right epic when one exists.
- The description has **Requirements** and **Acceptance** (template in [linear-delivery.md](linear-delivery.md#issue-template)).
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
