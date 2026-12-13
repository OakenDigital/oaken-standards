# HTTP API catalog — Ledgerly

Contract docs for the app's API routes (`src/app/api/**`). This file belongs to the project; Oaken created it once and will not change it.

Postman: workspace **Acme Ledger** (`00000000-0000-0000-0000-000000000000`), collection **Acme Ledger API**. Rules: [docs/oaken/postman.md](../oaken/postman.md).

## Sync rule

When you add, change, or remove an API route, the same PR updates:

1. This catalog: the row below and a page `docs/api/<endpoint>.md`.
2. The matching request in **Acme Ledger API**.

Checklist: [Keeping repo and Postman in sync](../oaken/postman.md#keeping-repo-and-postman-in-sync).

## Endpoints

| Method | Path | Auth | Doc | Postman request |
|---|---|---|---|---|
| `TODO` | `/api/todo` | TODO: none, session, or bearer token, plus required permission | TODO: link the endpoint page | TODO: folder / `METHOD /path` |
| `TODO` | `/api/todo` | TODO | TODO | TODO |

Replace the TODO rows with real routes. Delete a row in the same PR that removes its route.

## Endpoint page template

Each `docs/api/<endpoint>.md` covers:

- Method and path
- Purpose
- Auth and tenancy
- Request: headers, query, body
- Responses: status codes and shapes
- Limits (for example "disabled in production")
- Implementation path (`src/app/api/...`)
- Postman folder and request name (must match the collection)
