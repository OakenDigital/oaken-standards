# Linear setup — Ledgerly

The statuses and labels this project's workflow needs in team **Example Team** (`EXM`). Statuses are team-wide, so projects in the same team share them.

## Required statuses (in workflow order)

| Status | Type | Meaning |
|---|---|---|
| Backlog | backlog | Idea; not ready to build |
| Todo | unstarted | Accepted; not yet groomed for an agent |
| Design Needed | unstarted | needs-design; queued for the UI agent |
| Design Review | started | Figma posted; waiting on a human |
| Design Approved | unstarted | Human approved; queued for the PM Dev Ready groom |
| Dev Ready | unstarted | Requirements and acceptance are buildable; Developer may pick it up |
| In Progress | started | Someone or an agent is building it |
| Dev Complete | started | Implementation pushed; PR not yet open |
| In Review | started | PR open; waiting on review and CI |
| Done | completed | Merged and accepted |
| Canceled | canceled | Not doing |
| Duplicate | canceled | Duplicate of another issue |

## Required labels

| Label | Color | Meaning |
|---|---|---|
| `needs-design` | `#a259ff` | Figma design required before Dev Ready |
| `design-exempt` | `#bec2c8` | No Figma work needed |
| `needs-e2e` | `#26b5ce` | Playwright E2E child required after Done |
| `e2e-exempt` | `#bec2c8` | No Playwright E2E required |
| `e2e` | `#0f7488` | E2E child ticket; Test Engineer only |
| `e2e-complete` | `#4cb782` | E2E child is Done |

## How to create them

Pick the first option you can use.

### 1. Agent with Linear MCP (preferred)

Paste this into an agent that has Linear MCP or the Linear plugin (Cursor, Claude Code, Codex). It checks what exists and creates missing labels. Linear MCP cannot create statuses, so the agent reports any missing statuses. You can also print this prompt with `pnpm dlx @oakendigital/standards linear-setup --prompt`.

```text
Set up Linear for Ledgerly with the Linear MCP tools (Linear plugin or MCP server).
Team: Example Team (key EXM). Project: Acme Ledger.

If no Linear MCP tools are available in this session, say so and stop. The fallback is `LINEAR_API_KEY=... pnpm dlx @oakendigital/standards linear-setup`, run by a human or an agent that has the key.

1. Call list_issue_statuses for team EXM. Compare names with the required statuses below, ignoring case.
2. Call list_issue_labels for team EXM, including workspace labels. For each required label that is missing, call save_issue_label with its name, color, description, and team EXM.
3. Linear MCP cannot create workflow statuses. If any are missing:
   - If LINEAR_API_KEY is set in this environment, run `pnpm dlx @oakendigital/standards linear-setup`. It creates them through the API.
   - Otherwise, list them so a human can add them in Example Team → Settings → Workflow, in the order shown.
4. Do not rename, delete, or recolor existing statuses or labels.
5. Report which statuses are present or missing, and which labels you created or found.

Required statuses, in workflow order:
- Backlog (type: backlog) — Idea; not ready to build
- Todo (type: unstarted) — Accepted; not yet groomed for an agent
- Design Needed (type: unstarted) — needs-design; queued for the UI agent
- Design Review (type: started) — Figma posted; waiting on a human
- Design Approved (type: unstarted) — Human approved; queued for the PM Dev Ready groom
- Dev Ready (type: unstarted) — Requirements and acceptance are buildable; Developer may pick it up
- In Progress (type: started) — Someone or an agent is building it
- Dev Complete (type: started) — Implementation pushed; PR not yet open
- In Review (type: started) — PR open; waiting on review and CI
- Done (type: completed) — Merged and accepted
- Canceled (type: canceled) — Not doing
- Duplicate (type: canceled) — Duplicate of another issue

Required labels:
- needs-design (color #a259ff) — Figma design required before Dev Ready
- design-exempt (color #bec2c8) — No Figma work needed
- needs-e2e (color #26b5ce) — Playwright E2E child required after Done
- e2e-exempt (color #bec2c8) — No Playwright E2E required
- e2e (color #0f7488) — E2E child ticket; Test Engineer only
- e2e-complete (color #4cb782) — E2E child is Done
```

### 2. Linear API key (fallback)

```bash
LINEAR_API_KEY=lin_api_… pnpm dlx @oakendigital/standards linear-setup --dry-run   # preview
LINEAR_API_KEY=lin_api_… pnpm dlx @oakendigital/standards linear-setup             # create
```

Creates missing statuses and labels through Linear's API. Creating statuses may require a Linear admin. Anything it cannot create is listed for option 3.

### 3. By hand

In Linear: **Example Team → Settings → Workflow** for statuses (place them in the order above), and **Settings → Labels** for labels.
