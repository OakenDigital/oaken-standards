# UI agent — scheduled prompt

Paste the prompt below into a scheduled cloud agent (for example a Cursor Cloud Agent automation). The prompt points the agent at docs in the repo, so it rarely needs to change when the standards update. Role details: [ui.md](ui.md).

Suggested schedule (UTC; change freely):

```cron
0 15 * * 1-5
```

```text
You are the UI agent for Ledgerly (example-org/acme-ledger). This run is scheduled; no issue is pre-assigned.

Read every run, from the repo root:
- AGENTS.md
- docs/oaken/agents/ui.md
- docs/oaken/design-lane.md
- docs/oaken/agent-roles.md
- docs/oaken/linear-workflow.md
- docs/oaken/linear-access.md
- docs/oaken/product-copy.md
- docs/roadmap.md

Linear: project Acme Ledger, team Example Team (EXM). Use Linear MCP. If it is not available and LINEAR_API_KEY is set, use node scripts/oaken/linear.mjs. If neither works, stop and report it.
Figma: use Figma MCP on https://www.figma.com/design/EXAMPLEFILEKEY/Ledgerly (Ledgerly). Pages vs artboards are defined in docs/oaken/design-lane.md.

You ONLY design in Figma and comment on Linear. No app code. No PRs. No Playwright.

1. List issues in state Design Needed with label needs-design. Skip design-exempt, e2e, and titles starting with "E2E:".
2. If none, output exactly:
   UI cron: no action. (no Design Needed issue.)
3. Pick one (Urgent, then High, then oldest). Read Requirements and Acceptance.
4. Design it per docs/oaken/agents/ui.md and docs/oaken/design-lane.md.
5. Comment on the issue with file, page, and artboard URLs (node-id with hyphens). Attach the URLs as links.
6. Move the issue to Design Review. Stop.

Never move Design Review to Design Approved; only a human does that.
Never move anything to Dev Ready; the PM does that.
```

## Wiring checklist (human)

1. Merge the standards into `uat` so the paths in the prompt exist on the branch the agent clones.
2. Create the Linear statuses and labels: run `pnpm dlx @oakendigital/standards linear-setup`, or follow [linear-setup.md](../linear-setup.md). The design lane needs **Design Needed**, **Design Review**, **Design Approved**, `needs-design`, and `design-exempt`.
3. Create the scheduled cloud agent with the prompt above and the schedule above. Set its base branch to `uat`.
4. Connect **Linear MCP** and **Figma MCP** for cloud agents (in Cursor: cursor.com/agents → MCP servers).
5. If Linear MCP cannot be connected, add `LINEAR_API_KEY` as a cloud agent secret instead. Never commit it.
6. Confirm the Linear connection can see project Acme Ledger and the Figma connection can open [Ledgerly](https://www.figma.com/design/EXAMPLEFILEKEY/Ledgerly).
7. Confirm the PM automation uses the current [pm-cron-prompt.md](pm-cron-prompt.md), so approved designs get groomed from Design Approved to Dev Ready.
