# Repo rules win
If the repo has an AGENTS.md (or .cursor/rules), follow it. It overrides these personal rules, including which branch to branch from, which branch PRs target, test and verify commands, and Linear workflow.

# Preferred stack (when the repo does not say)
pnpm (never npm) · Next.js · Supabase · Tailwind · shadcn + shadcndesign Pro Blocks · Stripe · Vitest · Playwright
iOS: Swift 6 · SwiftUI · XcodeGen · Swift Package Manager · Swift Testing · XCUITest · SwiftLint + SwiftFormat

# "Use Oaken Standards"
When I say to use Oaken Standards (or oaken-standards) for a project of any kind (iOS, Next.js, Node, Workers, anything), set it up before writing app code. Oaken Standards is the private repo github.com/OakenDigital/oaken-standards. Use the oaken-standards skill if it is installed. If not, read `skills/oaken-standards/SKILL.md` in that repo (with git or your GitHub tools) and follow it; it explains how to get the CLI with or without `NODE_AUTH_TOKEN`. From the project folder run `init --agent` and follow the `instructions` it prints: ask me each group of setup questions with your question tool, never answer for me, and rerun with `--answers` until it says done.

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
