# Reaching Linear — Trail Notes

Every agent role reads and updates Linear. This page says how, in every environment.

Reach Linear in this order:

1. **Linear MCP server or Linear plugin.** If Linear tools are available in this session (`get_issue`, `list_issues`, `save_issue`, `save_comment`, `list_issue_statuses`, `list_issue_labels`, `save_issue_label`), use them.
2. **Linear API key.** If no Linear tools are available and `LINEAR_API_KEY` is set, use `node scripts/oaken/linear.mjs`. It does the same operations through Linear's API. Command list: [linear-access.md](../../docs/oaken/linear-access.md).
3. **Neither.** Stop and report that Linear is not reachable. Do not guess an issue's state, invent issue IDs, or skip the ticket workflow.

Never print, log, or commit `LINEAR_API_KEY`.

## Which path to use

| Environment | Linear MCP or plugin | API key fallback |
|---|---|---|
| Cursor on a laptop | Linear plugin, or Linear MCP in Cursor settings | Rarely needed |
| Claude Code on a laptop | `claude mcp add --transport http linear https://mcp.linear.app/mcp` | Rarely needed |
| Codex | Add the Linear MCP server (`https://mcp.linear.app/mcp`) in Codex settings | If MCP is not connected |
| Cursor Cloud agents | Connect Linear under MCP servers in the Cursor dashboard | Add `LINEAR_API_KEY` as a cloud secret if the Linear MCP cannot be connected |
| Other cloud agents, CI, scripts | Usually not available | `LINEAR_API_KEY` secret |

MCP is preferred because it uses each person's own Linear sign-in and needs no stored secret. The API key acts as the person who created it, so for shared cloud agents use a key from a dedicated agent user when you can.

## Command reference

`node scripts/oaken/linear.mjs` reads the team (`OAK`) and project (**Trail Notes**) from `oaken.config.json` and prints JSON.

| Task | Linear MCP tool | Fallback command |
|---|---|---|
| Read an issue | `get_issue` | `node scripts/oaken/linear.mjs issue OAK-123` |
| List issues by state | `list_issues` (project, state) | `node scripts/oaken/linear.mjs list --state "Dev Ready"` |
| List by label | `list_issues` (label) | `node scripts/oaken/linear.mjs list --label e2e` |
| Create an issue | `save_issue` (no id) | `node scripts/oaken/linear.mjs create --title "…" --description-file body.md --state "Todo" --label … --parent OAK-100` |
| Change state | `save_issue` (id, state) | `node scripts/oaken/linear.mjs move OAK-123 "In Review"` |
| Comment | `save_comment` | `node scripts/oaken/linear.mjs comment OAK-123 "text"` or `--file notes.md` |
| Attach a PR link | `save_issue` (links) | `node scripts/oaken/linear.mjs link OAK-123 https://github.com/… "PR"` |
| Add or remove a label | `save_issue` (`addLabels` / `removeLabels`) | `node scripts/oaken/linear.mjs label OAK-123 add needs-e2e` |
| List statuses | `list_issue_statuses` | `node scripts/oaken/linear.mjs states` |
| List labels | `list_issue_labels` | `node scripts/oaken/linear.mjs labels` |
| Create a label | `save_issue_label` | `pnpm dlx @oakendigital/standards linear-setup` |
| Create a status | Not possible with MCP | `pnpm dlx @oakendigital/standards linear-setup` (API), or by hand |
| Anything else | — | `node scripts/oaken/linear.mjs query '<graphql>' '<variables json>'` |

## Getting an API key

1. In Linear: **Settings → Security & access → Personal API keys → New key**.
2. Locally: `export LINEAR_API_KEY=lin_api_…` in your shell, never in a committed file.
3. Cloud agents: add `LINEAR_API_KEY` in the agent product's secrets.
4. Revoke the key in Linear if it leaks.

## When Linear is unreachable

If neither MCP tools nor `LINEAR_API_KEY` are available, stop and report it. Do not continue a ticketed workflow without being able to read the issue and update its state.
