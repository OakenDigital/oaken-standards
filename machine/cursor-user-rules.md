# Repo rules win
If the repo has an AGENTS.md (or .cursor/rules), follow it. It overrides these personal rules, including which branch to branch from, which branch PRs target, test and verify commands, and Linear workflow.

# Preferred stack (when the repo does not say)
pnpm (never npm) · Next.js · Supabase · Tailwind · shadcn + shadcndesign Pro Blocks · Stripe · Vitest · Playwright

# Linear access
Use Linear MCP or the Linear plugin when available. If not, and LINEAR_API_KEY is set, use `node scripts/oaken/linear.mjs` in Oaken repos (or Linear's GraphQL API). If neither, stop and say Linear is unreachable. Never print the key.

# Ticketed work (when the repo has no delivery doc)
1. Read the Linear issue; use its suggested branch name without renaming.
2. git fetch; check out the repo's integration branch (AGENTS.md says which; otherwise the default branch from origin/HEAD); pull; create or update the issue branch.
3. Implement the acceptance criteria only.
4. Add or update unit tests; run the repo's test command.
5. Run lint, typecheck, and build from the right package root.
6. Update docs for changed behavior.
7. Push and open a PR into the integration branch, linked to the Linear issue, with a summary and verification.
