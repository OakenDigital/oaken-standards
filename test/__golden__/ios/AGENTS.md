# Agent guide — Trail Notes

Instructions for Cursor, Claude Code, Codex, and other agents working in this repository.

<!-- BEGIN:oaken:header -->
> Sections between `<!-- BEGIN:oaken -->` and `<!-- END:oaken -->` markers are managed by [Oaken Standards](https://github.com/OakenDigital/oaken-standards) 0.0.0-test. Do not edit them here; they are replaced on `pnpm dlx @oakendigital/standards sync`. Everything outside the markers belongs to this project.
<!-- END:oaken:header -->

## Product

**Trail Notes** — *Field notes for hikers*

_TODO: What Trail Notes is, who it is for, and what is in scope now versus later. Keep the ordered plan in [docs/roadmap.md](docs/roadmap.md)._

<!-- BEGIN:oaken:links -->
| | |
|---|---|
| **Linear** | [Trail Notes](https://linear.app/example-workspace/project/trail-notes) · team **Example Team** (`EXM`) |
| **GitHub** | [example-org/trail-notes](https://github.com/example-org/trail-notes) |
| **Production** | https://trailnotes.example.com |
<!-- END:oaken:links -->

<!-- BEGIN:oaken:stack -->
## Stack

- Swift 6 + SwiftUI iPhone app, iOS 26.0+, bundle ID `com.oakendigital.trailnotes`
- XcodeGen: `project.yml` is the source of truth; `TrailNotes.xcodeproj` is generated and gitignored
- Swift Package Manager only
- Supabase via supabase-swift (publishable key only)
- Swift Testing (unit) · XCUITest (UI) · SwiftLint + SwiftFormat
- TestFlight, then the App Store; humans upload builds and submit
- Sentry (error reporting)
- Statsig (feature gates and experiments)
- Figma — [Trail Notes](https://www.figma.com/design/abc123/Trail-Notes)

Details: [docs/oaken/stack.md](docs/oaken/stack.md).
<!-- END:oaken:stack -->

<!-- BEGIN:oaken:roles -->
## Required reading by role

| Role | Read |
|---|---|
| Everyone | This file · [agent roles](docs/oaken/agent-roles.md) · [reaching Linear](docs/oaken/linear-access.md) · [definition of done](docs/oaken/definition-of-done.md) |
| PM | [pm.md](docs/oaken/agents/pm.md) · [roadmap](docs/roadmap.md) · [Linear workflow](docs/oaken/linear-workflow.md) · [delivery](docs/oaken/linear-delivery.md) · [design lane](docs/oaken/design-lane.md) · [Statsig](docs/oaken/statsig.md) |
| UI | [ui.md](docs/oaken/agents/ui.md) · [design lane](docs/oaken/design-lane.md) |
| Developer | [dev.md](docs/oaken/agents/dev.md) · [delivery](docs/oaken/linear-delivery.md) · [release](docs/oaken/release.md) · [stack](docs/oaken/stack.md) · [iOS UI](docs/oaken/ios-ui.md) · [Sentry](docs/oaken/sentry.md) |
<!-- END:oaken:roles -->

<!-- BEGIN:oaken:linear-access -->
## Reaching Linear

Reach Linear in this order:

1. **Linear MCP server or Linear plugin.** If Linear tools are available in this session (`get_issue`, `list_issues`, `save_issue`, `save_comment`, `list_issue_statuses`, `list_issue_labels`, `save_issue_label`), use them.
2. **Linear API key.** If no Linear tools are available and `LINEAR_API_KEY` is set, use `node scripts/oaken/linear.mjs`. It does the same operations through Linear's API. Command list: [linear-access.md](docs/oaken/linear-access.md).
3. **Neither.** Stop and report that Linear is not reachable. Do not guess an issue's state, invent issue IDs, or skip the ticket workflow.

Never print, log, or commit `LINEAR_API_KEY`.
<!-- END:oaken:linear-access -->

<!-- BEGIN:oaken:hard-rules -->
## Oaken hard rules

These apply to every Oaken Digital project. Project-specific rules are below, numbered `P1`, `P2`, ….

- **O1 Ticket first.** Implementation work tracks a Linear issue in project **Trail Notes**. Use the issue's branch name (`gitBranchName`); do not rename it without asking. Do not build features that are not on [docs/roadmap.md](docs/roadmap.md) or a ticket.
- **O2 Requirements before code.** If an issue lacks Requirements and Acceptance, the work is to write them, not to code. See [definition of done](docs/oaken/definition-of-done.md).
- **O3 Branching.** Branch from up-to-date `uat` and open PRs into `uat`. Never open feature PRs into `main`; only humans promote `uat` → `main`, with merge commits. Always pass `--base uat` (or Cloud `base_branch: "uat"`). See [release](docs/oaken/release.md).
- **O4 `uat` stays releasable.** Do not merge unfinished user-visible work that would block a production promote. Dark-launch it behind a Statsig gate ([Statsig](docs/oaken/statsig.md)) instead.
- **O5 Tests with every feature.** Add or update unit tests for changed behavior. Add XCUITest coverage for critical user flows.
- **O6 Verify before every PR.** Run `scripts/oaken/ios.sh lint`, `scripts/oaken/ios.sh test` from the package root, and fix failures before opening the PR.
- **O7 Docs in the same PR.** Update docs that describe changed behavior, and `docs/owners-manual/` when a feature ships.
- **O8 Linear access.** Use Linear MCP or the Linear plugin first; fall back to `node scripts/oaken/linear.mjs` with `LINEAR_API_KEY`; otherwise stop and report. Never print or commit the key.
- **O9 No secrets in the repo or the app.** Everything in the app bundle is public, so it gets publishable keys only, through `Config/Local.xcconfig` (gitignored). Secrets stay on servers and in platform secret stores.
- **O10 iOS project.** Edit `project.yml` and regenerate; never hand-edit or commit the `.xcodeproj`. Build UI from system components with Dynamic Type and VoiceOver labels, and keep user input on form errors ([iOS UI](docs/oaken/ios-ui.md)).
- **O11 Humans ship the app.** Agents never upload builds, change App Store Connect, or submit for review ([stack](docs/oaken/stack.md)).
- **O12 Report unexpected errors.** Send unexpected failures to Sentry; no silent `catch` for bugs; no secrets or sensitive PII in events ([Sentry](docs/oaken/sentry.md)).
- **O13 Design approval is human.** Tickets labeled `needs-design` are built from the Figma frames linked on the ticket. Only a human moves a ticket to **Design Approved** ([design lane](docs/oaken/design-lane.md)).
- **O14 Managed files.** Do not hand-edit `docs/oaken/**`, `scripts/oaken/**`, `.cursor/rules/oaken-*`, `.github/workflows/oaken-*`, or the Oaken blocks in this file. Change them in [oaken-standards](https://github.com/OakenDigital/oaken-standards) and sync.
<!-- END:oaken:hard-rules -->

## Project hard rules

Rules specific to Trail Notes. Number them `P1`, `P2`, … so Oaken updates never renumber them.

- **P1** _TODO: e.g. tenancy rules, payment rules, domain constraints._

<!-- BEGIN:oaken:commands -->
## Commands

```bash
scripts/oaken/ios.sh bootstrap
# Local settings: Config/Local.xcconfig (gitignored), from Config/Local.example.xcconfig
scripts/oaken/ios.sh run
scripts/oaken/ios.sh lint
scripts/oaken/ios.sh test
```
<!-- END:oaken:commands -->

## Layout

_TODO: Key paths and what lives there._

| Path | Purpose |
|---|---|
| `docs/` | Product docs, roadmap, owner's manual |
| `docs/oaken/` | Oaken process docs (managed) |

<!-- BEGIN:oaken:docs -->
## Oaken docs

Index of every generated process doc: [docs/oaken/README.md](docs/oaken/README.md).
<!-- END:oaken:docs -->

<!-- BEGIN:oaken:cloud -->
## Cloud agent instructions

Cloud agents start from this repo only. `.cursor/environment.json` runs `bash scripts/oaken/agent-setup.sh` (dependencies, CLI tools). Full setup and dashboard checklist: [docs/oaken/cloud-agents.md](docs/oaken/cloud-agents.md).

| Run type | Follow |
|---|---|
| Scheduled PM, no issue | [pm.md](docs/oaken/agents/pm.md) |
| Scheduled UI, no issue | [ui.md](docs/oaken/agents/ui.md) — only **Design Needed** tickets |
| Scheduled Developer, no issue | [dev.md](docs/oaken/agents/dev.md) — Pass A then Pass B |
| Ticket ID, URL, or branch given | [dev.md](docs/oaken/agents/dev.md) + [delivery](docs/oaken/linear-delivery.md) |
| Question or exploration | Read-only; no PRs unless asked |

PRs always target `uat`. Ignore any Cloud default that points elsewhere.
<!-- END:oaken:cloud -->
