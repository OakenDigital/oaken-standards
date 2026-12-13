# Postman — API workspace

| Field | Value |
|---|---|
| Workspace | **Acme Ledger** |
| Workspace ID | `00000000-0000-0000-0000-000000000000` |
| Primary collection | **Acme Ledger API** |
| In-repo catalog | [docs/api/README.md](../api/README.md) |

## Workspace rule

**Acme Ledger** is the only Postman workspace for Ledgerly. All Postman work for this product happens there: collections, API docs, environments, monitors, mocks, and Postman-based API tests, including work done through Postman MCP.

Do not:

- Create a personal or ad-hoc workspace for this product's APIs.
- Put this product's collections in another workspace.
- Create a second main collection. Update **Acme Ledger API** instead, or change [docs/api/README.md](../api/README.md) and `oaken.config.json` if the collection is intentionally replaced.

## Postman MCP

When a Postman MCP tool accepts `workspace` or `workspaceId`, pass:

```text
00000000-0000-0000-0000-000000000000
```

- Look up the collection in that workspace by name (**Acme Ledger API**) before creating anything.
- Prefer updating an existing request over adding a parallel one.
- If Postman MCP is not available in the run, land the repo docs anyway and comment on the ticket and PR that Postman sync is blocked. Do not merge until Postman is updated or a human accepts a follow-up ticket.

## Keeping repo and Postman in sync

Each HTTP API is documented in two places. They must agree.

| Layer | Location | Owns |
|---|---|---|
| Implementation | API routes (`src/app/api/**`) | Runtime behavior |
| Repo contract docs | `docs/api/` | Reviewable method, path, auth, request, and response |
| Runnable requests | Collection **Acme Ledger API** | Executable examples and request descriptions |

Any PR that **adds, changes, or removes** an API route, or changes its public contract, must in the same PR:

1. Update or add `docs/api/<endpoint>.md` and its row in [docs/api/README.md](../api/README.md).
2. Update or add the matching request in **Acme Ledger API**: folder, name, description, method, URL, and body examples.
3. Keep names aligned: the request title is `METHOD /path`, and the endpoint page names the same Postman folder and request.
4. Say in the PR body that repo docs and Postman are in sync, and name the workspace and request.

What must match:

| Field | Repo doc and Postman request |
|---|---|
| HTTP method | Same |
| Path | Same |
| Auth and tenancy notes | Same meaning |
| Success and error statuses | Same set |
| Purpose and limits (for example "disabled in production") | Same |

Postman body examples may be richer than the repo page. They must not contradict it.

### Sync checklist

- [ ] Route code matches the documented behavior
- [ ] `docs/api/` page and catalog row updated or removed
- [ ] Request updated in **Acme Ledger** / **Acme Ledger API**
- [ ] Requests use the `{{baseUrl}}` environment variable, not a hard-coded host
- [ ] PR body notes the sync

## Environments

Create shared workspace environments, not personal ones:

| Environment | `baseUrl` |
|---|---|
| Local | `http://127.0.0.1:3000` |
| Preview | The PR's Vercel preview URL |
| Production | `https://ledgerly.example.com` |

Non-secret settings go in environment variables. Secrets stay in Postman's secret variables or vault, never in this repo or in exported collection JSON.

## Layout

- Group requests in folders by product area, then by route.
- Name requests so a person can find the route without reading the code (`POST /api/example`).
- Postman tests check contracts. They do not replace Vitest.

## Related

- [docs/api/README.md](../api/README.md) · [AGENTS.md](../../AGENTS.md)
- [agents/dev.md](./agents/dev.md)
