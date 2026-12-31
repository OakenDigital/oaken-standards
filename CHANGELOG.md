# Changelog

Each section is printed into project PRs by `oaken sync`. Describe rule changes in plain words: what agents and people now do differently.

## Unreleased

- The standards repo and package are public under the MIT license. Agents and people can clone and build the CLI with no token.
- `init` suggests the GitHub repo owner from the folder's `origin` remote, or `OAKEN_GITHUB_OWNER` when there is none, and the iOS bundle ID from that owner (`com.<owner>.<name>`). Oaken Digital is only the last fallback.

## 0.2.0

- New stack: **iOS (SwiftUI)**, `stack-ios-swiftui`. Swift 6 and SwiftUI with an XcodeGen `project.yml`, Swift Package Manager, Swift Testing and XCUITest, SwiftLint and SwiftFormat. `scripts/oaken/ios.sh` bootstraps, lints, tests, runs, and takes simulator screenshots. Settings live in `Config/Local.xcconfig` (gitignored) and only publishable values reach the app. Agents never upload builds or submit to App Review. Cloud agents for iOS repos run on macOS. An existing Xcode project is kept as is.
- `AGENTS.md`, the definition of done, release, Sentry, Statsig, and cloud-agent docs use iOS wording in iOS projects (XCUITest instead of Playwright, "no secrets in the app", TestFlight and App Review steps).
- `oaken init --agent`: AI agents ask you the init questions in their own interface (AskQuestion in Cursor, AskUserQuestion in Claude Code) and pass your answers back with `--answers`. The terminal prompts ask the same questions.
- Agent skill `oaken-standards` and `setup-machine --install-skill`: say "use Oaken Standards" to an agent to start setup. The suggested Cursor user rules include the same trigger and work on their own in a cloud agent, for any stack: the agent clones and builds the standards repo when it has no registry token. The "Other" stack choice covers Node, Cloudflare Workers, and anything without a stack module.
- `oaken-check` needs no per-repo package access once `@oakendigital/standards` is public.
- The design lane is no longer on by default in `init`, because it needs a Figma file. Add it with `oaken add design-lane` when the file exists.
- On macOS, `agent-setup.sh` installs unknown CLI tools with Homebrew when it is available.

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
