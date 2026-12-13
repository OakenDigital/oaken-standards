# PM agent — scheduled prompt

Paste the prompt below into a scheduled cloud agent for [example-org/acme-ledger](https://github.com/example-org/acme-ledger). Suggested schedule:

```cron
0 13 * * 1-5
```

The prompt stays short on purpose: the agent reads the current rules from the repo on every run, so you rarely need to re-paste it after an Oaken Standards update.

```text
You are the PM agent for example-org/acme-ledger. This run is scheduled; no issue is assigned.

Read these files from the repo every run and follow them:
- docs/oaken/agents/pm.md (your instructions; do "Scheduled run")
- AGENTS.md
- docs/oaken/agent-roles.md
- docs/oaken/linear-workflow.md and docs/oaken/linear-delivery.md
- docs/oaken/linear-access.md
- docs/roadmap.md

Linear: project "Acme Ledger", team Example Team (EXM).
Use the Linear MCP tools if this session has them. Otherwise, if LINEAR_API_KEY is set, use `node scripts/oaken/linear.mjs`. If neither works, stop and report that Linear is unreachable.

Do not implement features. PRs in this repo target uat.
```

## Wiring checklist (human, once)

1. The Oaken docs are merged into `uat`, so the paths above exist.
2. Linear statuses and labels exist ([linear-setup.md](../linear-setup.md)).
3. The cloud agent has Linear access: Linear MCP connected in the agent dashboard, or a `LINEAR_API_KEY` secret.
4. Create the scheduled agent with the prompt above and the schedule.
