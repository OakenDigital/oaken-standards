# Changelog

Each section is printed into project PRs by `oaken sync`. Describe rule changes in plain words: what agents and people now do differently.

## 0.1.0

First release, extracted from Oaken Digital's reference projects.

- `AGENTS.md` with Oaken hard rules, role reading table, commands, and cloud agent instructions, plus project-owned Product and Project hard rules sections.
- Roles: PM, Developer, and Human (core); UI (design lane); Test Engineer (e2e lane). Each has a role doc and a pasteable scheduled prompt.
- Linear workflow, delivery steps, definition of ready and done, issue template.
- Linear access order for every agent: Linear MCP or plugin first, then `node scripts/oaken/linear.mjs` with `LINEAR_API_KEY`, otherwise stop and report.
- `oaken linear-setup`: prints an agent prompt for Linear MCP; with `LINEAR_API_KEY` it creates missing statuses and labels through the API.
- Release flows: `uat` → `main` with enforcement and release-branch tooling, or trunk.
- Stacks: Next.js + Supabase (default) and Next.js + Neon. Integrations: Sentry, Statsig, Postman.
- Cloud agents: `.cursor/environment.json` runs `scripts/oaken/agent-setup.sh`; dashboard checklist in `docs/oaken/cloud-agents.md`.
- CI: `oaken-check` drift check; coverage gate on releasable branches when configured.
