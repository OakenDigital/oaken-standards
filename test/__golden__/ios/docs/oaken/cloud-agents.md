# Cloud agents — Trail Notes

How cloud agents (Cursor Cloud and similar products) get a working environment for this repo, and the one-time dashboard setup a human does.

## How it works

A cloud agent starts in a fresh virtual machine (VM). The VM has **only this repo**. It has none of your laptop's settings, global rules, MCP logins, or tools. Everything the agent needs comes from:

| Source | Provides |
|---|---|
| This repo | `AGENTS.md`, `docs/oaken/**`, rules, and the setup script |
| [`.cursor/environment.json`](../../.cursor/environment.json) | Runs `bash scripts/oaken/agent-setup.sh` when the VM starts, on a macOS VM because Xcode builds need macOS |
| The agent product's dashboard | Repo access, secrets, MCP servers, schedules |

The agent never installs or runs the `oaken` tool and never needs a GitHub Packages token.

## The setup script

[`scripts/oaken/agent-setup.sh`](../../scripts/oaken/agent-setup.sh) is safe to re-run and works on macOS; iOS builds need Xcode, so this repo's cloud agents run on macOS.

| Step | Fails the script? |
|---|---|
| Report whether Node is installed (only `scripts/oaken/linear.mjs` uses it) | No |
| `scripts/oaken/ios.sh bootstrap` | **Yes** |
| Install missing command-line tools: `gh`, `xcodegen`, `swiftlint`, `swiftformat` | No |
| List required keys missing from `Config/Local.xcconfig` (names only) | No |
| Say whether `LINEAR_API_KEY` is set | No |

It does **not**:

- start the dev server (`scripts/oaken/ios.sh run`) or any other long-running process,
- print secret values,
- download standards or call the Oaken package registry,
- upload builds or change App Store Connect.

## Cursor dashboard: one-time setup

Do this at [cursor.com/agents](https://cursor.com/agents).

### 1. Repo access

Make sure the Cursor GitHub app can read and push to [example-org/trail-notes](https://github.com/example-org/trail-notes).

### 2. Secrets

Add secrets for cloud agents. They reach the VM as environment variables. **Never put production secrets in an agent VM.** Use local or UAT values only.

| Name | Exposure | Required | Notes |
|---|---|---|---|
| `LINEAR_API_KEY` | Server only | No | Fallback when Linear MCP is unavailable (cloud agents, CI). Never commit. |
| `SUPABASE_URL` | Public (ships in the app) | Yes | Supabase API URL; build setting in Config/Local.xcconfig, read from Info.plist |
| `SUPABASE_PUBLISHABLE_KEY` | Public (ships in the app) | Yes | Supabase publishable key (sb_publishable_…); ships in the app bundle |
| `SENTRY_DSN` | Public (ships in the app) | No | Sentry DSN the app reports to; ships in the app bundle |
| `STATSIG_CLIENT_KEY` | Public (ships in the app) | No | Statsig client SDK key (publishable); ships in the app bundle |

Public values ship in the app bundle, where anyone with the app can read them. Never add a secret key for the app.

### 3. MCP servers

Connect these once for cloud agents (**+** → **MCP Servers** on [cursor.com/agents](https://cursor.com/agents)). Credentials stay in the dashboard and are never committed.

| Server | Needed | Used for |
|---|---|---|
| Linear | **Always** | Reading and updating issues |
| Figma | Yes (design lane) | Design context for UI and Developer agents |

After connecting Linear, check that the connection can see the **Trail Notes** project in the **Example Team** team.

### 4. Test it

Start a cloud agent on the repo with a harmless prompt, such as "Read AGENTS.md and run the verification commands." Confirm the setup script finished and `scripts/oaken/ios.sh lint && scripts/oaken/ios.sh test` ran.

## Linear access

Agents use Linear MCP first. If Linear MCP cannot be connected for cloud agents, add `LINEAR_API_KEY` as a cloud secret. Agents then fall back to `node scripts/oaken/linear.mjs`.

Reach Linear in this order:

1. **Linear MCP server or Linear plugin.** If Linear tools are available in this session (`get_issue`, `list_issues`, `save_issue`, `save_comment`, `list_issue_statuses`, `list_issue_labels`, `save_issue_label`), use them.
2. **Linear API key.** If no Linear tools are available and `LINEAR_API_KEY` is set, use `node scripts/oaken/linear.mjs`. It does the same operations through Linear's API. Command list: [linear-access.md](../../docs/oaken/linear-access.md).
3. **Neither.** Stop and report that Linear is not reachable. Do not guess an issue's state, invent issue IDs, or skip the ticket workflow.

Never print, log, or commit `LINEAR_API_KEY`.

Quick check from an agent run: `list_issues` (Linear MCP) or `node scripts/oaken/linear.mjs list --limit 5`.

## Scheduled role agents

Create one scheduled cloud agent per row. Paste the prompt from the file, set the schedule, and confirm its MCP servers are connected. Each prompt tells the agent to read its role docs from the repo on every run, so you rarely need to re-paste after a standards update.

| Agent | Prompt | Schedule | Needs |
|---|---|---|---|
| PM | [agents/pm-cron-prompt.md](agents/pm-cron-prompt.md) | `0 13 * * 1-5` | Linear |
| UI | [agents/ui-cron-prompt.md](agents/ui-cron-prompt.md) | `0 15 * * 1-5` | Linear, Figma |
| Developer | [agents/dev-cron-prompt.md](agents/dev-cron-prompt.md) | `0 */12 * * *` | Linear, Figma |

Schedules are cron expressions in UTC.

## Pull requests

Agents open every PR **into `uat`**: `gh pr create --base uat`, or `base_branch: "uat"` with Cursor Cloud's `ManagePullRequest`. Ignore any dashboard or tool default that points elsewhere. See [release.md](release.md).

## Other cloud agent products

Claude Code on the web, Codex, and similar products each have a setup-script setting. Point it at the same command:

```bash
bash scripts/oaken/agent-setup.sh
```

Then add the same secrets and connect Linear (or set `LINEAR_API_KEY`) in that product. Codex reads `AGENTS.md` directly. Claude Code reads `CLAUDE.md`, which imports `AGENTS.md`.

## Recreating `Config/Local.xcconfig`

`Config/Local.xcconfig` is gitignored, so a new VM does not have it. During setup, `scripts/oaken/ios.sh config` writes every missing key from the environment variable of the same name, so add the keys in the secrets table as cloud secrets. To fill it by hand, copy `Config/Local.example.xcconfig` and write URLs as `https:/$()/host`.

Re-run `scripts/oaken/ios.sh config` and `bash scripts/oaken/agent-setup.sh` to confirm no required keys are missing.

## Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| Setup fails at the dependency install | Lockfile out of date, or wrong package manager | Run `scripts/oaken/ios.sh bootstrap` locally, commit the lockfile, and retry |
| `iOS builds need macOS with Xcode` | The VM runs Linux | Set `"platform": "macos"` in `.cursor/environment.json` and rebuild the environment |
| `No iPhone simulator found` | No iOS simulator runtime on the VM | `xcodebuild -downloadPlatform iOS`, or set `OAKEN_IOS_SIMULATOR` to an installed simulator |
| A CLI tool is still missing | No network, no `sudo`, or no Homebrew | Read the setup warning. Install the tool by hand for this run |
| App reads empty settings | `Config/Local.xcconfig` missing or incomplete | See [Recreating `Config/Local.xcconfig`](#recreating-configlocalxcconfig) |
| Agent says Linear is not reachable | Linear MCP not connected for cloud agents and no `LINEAR_API_KEY` | Connect Linear MCP in the dashboard, or add `LINEAR_API_KEY` as a cloud secret |
| `node scripts/oaken/linear.mjs` returns 401 | `LINEAR_API_KEY` is wrong or revoked | Create a new personal API key in Linear and update the secret |
| Agent cannot see the project's issues | Linear connection lacks access to **Trail Notes** | Reconnect Linear with an account in the **Example Team** team |
| PR opened against the wrong branch | Tool default base branch | Close it and reopen with `--base uat` |
| Scheduled agent never runs | Schedule or repo not saved in the dashboard | Check the automation at [cursor.com/agents](https://cursor.com/agents) |
