# Supabase — Ledgerly

Environments, migrations, row level security (RLS), and auth email settings. Stack overview: [stack.md](./stack.md).

This doc holds project refs and public URLs only. Keys, database passwords, and access tokens never go here.

## Environments

| Environment | Supabase project | API URL | App URL (`NEXT_PUBLIC_SITE_URL`) | Data |
|---|---|---|---|---|
| Local | Docker (`supabase start`) | `http://127.0.0.1:54321` | `http://127.0.0.1:3000` | Disposable; `supabase db reset` is fine |
| UAT | not set | not set | not set | Test data only |
| Production | not set | not set | `https://ledgerly.example.com` | Real customer data |

The project ref is the subdomain of `NEXT_PUBLIC_SUPABASE_URL`. Set refs in `oaken.config.json` under `supabase.projects`.

| Environment | Create a project? | Reset or wipe | Apply schema |
|---|---|---|---|
| Local | No, Docker | Fine | `supabase db reset` or `supabase migration up` |
| UAT | Only if not set above | Do not wipe casually | link, `supabase migration list`, `supabase db push` |
| Production | Only if not set above. **Never create a second one** | Never for cleanup | link, `supabase migration list`, `supabase db push` |

Check that Vercel and the Auth redirect allowlist for each environment point at the matching project, never UAT for production or the reverse.

## Docker

`supabase start` runs the local stack in Docker. **Start Docker first**; the CLI fails without it.

Cloud agent VMs often have no systemd. `scripts/oaken/agent-setup.sh` starts Docker; see [cloud-agents.md](./cloud-agents.md) if it does not.

`supabase status` prints the local URLs and keys. Unit tests mock Supabase and do not need Docker.

## Migrations

Schema lives in `supabase/migrations/` as named, timestamped files. Create one with:

```bash
supabase migration new <short_snake_case_name>
```

- One change per file, named for what it does.
- Never edit a migration that has been applied to UAT or production. Add a new one.
- Enable RLS and add policies in the same migration that creates the table.
- Add `GRANT`s for `authenticated` (and `service_role` where server code needs it) when the table needs them. Policies alone do not grant access.

### Local

```bash
supabase start          # Docker must be running
supabase db reset       # apply all migrations and seed; destroys local data
supabase migration up   # apply only new files while local is running
```

### Hosted (UAT and production)

**Deploys do not apply migrations.** Vercel ships app code only. Merging a migration PR changes nothing in hosted Postgres until someone runs `supabase db push`.

Requires Supabase CLI auth (`supabase login` or `SUPABASE_ACCESS_TOKEN`) and the project database password.

```bash
supabase link --project-ref <project-ref>
supabase migration list   # compare local and remote versions
supabase db push          # apply pending files
```

| Target | When to push |
|---|---|
| UAT | After the PR merges into `uat` |
| Production | After the change reaches `main`, from a checkout of that commit |

Run `migration list` before every push and confirm you linked the intended project.

Smoke-check a new table through PostgREST:

```bash
curl -s "$NEXT_PUBLIC_SUPABASE_URL/rest/v1/<table>?select=id&limit=1" \
  -H "apikey: $SUPABASE_SECRET_KEY" \
  -H "Authorization: Bearer $SUPABASE_SECRET_KEY"
```

| Result | Meaning |
|---|---|
| `[]` or rows, HTTP 200 | Applied |
| `PGRST205` / "Could not find the table" | Migration not applied |
| Permission error | Table exists; grants or RLS are missing |

### PR bodies

A PR that adds a migration must say so. List the files and the push it needs, for example:

```text
Migrations: supabase/migrations/<file>.sql
Needs `supabase db push` on UAT after merge and on production after it reaches main.
```

Cloud agents usually have only API keys. Those can read and write data but cannot run DDL or `db push`. A human with the database password or an access token applies hosted migrations.

## RLS and tenancy

### Tenancy

- Business data is scoped by a tenant id column (for example `organization_id`) with a foreign key to the tenant table.
- Never ship a query that crosses tenants without an explicit security review.
- When one tenant-scoped row references another, use a composite foreign key on `(id, <tenant_id>)` so both rows must share a tenant.

### Every table gets RLS

| Rule | How |
|---|---|
| Reads | Allowed only for members of the row's tenant, through a helper such as `is_org_member(<tenant_id>)` |
| Writes | Gated by role, through a helper such as `has_org_permission(<tenant_id>, module, action)` |
| App mirror | Server code checks the same module and action names (for example `can(role, module, action)`) before writing. Keep the names identical in SQL and TypeScript |
| Bootstrap | Steps that must run before a membership exists (create tenant, seed roles, add the creator) go through `security definer` RPCs |

A role with only `read` must be denied every insert, update, and delete by policy, not just hidden in the UI.

### Secret key client

The admin client (`SUPABASE_SECRET_KEY`) bypasses RLS. Allowed uses:

- Webhooks and background jobs with no user session.
- Lookups by an unguessable token (public share links).
- Writes to platform-wide tables after an app-level operator check (below).
- Ops scripts that intentionally work across tenants.

Never import the admin client into Client Components. Never expose `SUPABASE_SECRET_KEY` to the browser.

### Exception: platform-wide singleton tables

Some tables hold settings for the whole platform, not one tenant. They are the documented exception to tenant scoping:

- No tenant id column, and not mapped to a tenant permission module.
- Authenticated users may read non-secret columns at most. Revoke `SELECT` on secret columns from `authenticated`.
- No write policies for `authenticated`. Writes go through the admin client after the app checks a **platform operator** flag.
- A platform operator flag (for example in Supabase Auth `app_metadata`) is not the tenant `admin` role. Never grant it through the tenant permission matrix.
- List each exception table in the project's own RLS doc (for example `docs/rls.md`) with the reason.

### Verify

1. Apply migrations locally: `supabase db reset`.
2. In Studio or `psql`, as a user who belongs only to tenant A:
   - Selecting from a tenant table returns only tenant A rows.
   - Selecting tenant B by id returns zero rows.
   - As a read-only role, an update on tenant A updates zero rows or fails.
3. Add Vitest coverage for the app-side permission check (for example `can("viewer", module, "update") === false`).
4. Record new tables and their policies in the project's RLS doc.

## Auth email confirmation

| Environment | Confirm email | Why |
|---|---|---|
| Local | **Off** (`[auth.email] enable_confirmations = false` in `supabase/config.toml`) | Signup returns a session at once. Other auth mail lands in local Mailpit (`supabase status` prints its URL) |
| UAT | **On** | Users verify before signing in |
| Production | **On** | Same as UAT |

Keep local confirmations off in git unless a test harness needs them. Restart local Auth (`supabase stop`, then `supabase start`) after changing `config.toml`.

Hosted setup, per project, in the Supabase dashboard:

1. **Authentication → Providers → Email:** enable **Confirm email**.
2. **Authentication → URL configuration:** set Site URL to that environment's `NEXT_PUBLIC_SITE_URL`, and add `<site URL>/auth/callback` to Redirect URLs.
3. **Authentication → Email Templates:** use the branded templates committed under `supabase/templates/` when the project has them.

| Environment | Site URL | Redirect URL |
|---|---|---|
| Local (`config.toml`) | `http://127.0.0.1:3000` | `http://127.0.0.1:3000/auth/callback` |
| UAT | not set | not set |
| Production | `https://ledgerly.example.com` | `https://ledgerly.example.com/auth/callback` |

## Related

- [stack.md](./stack.md) · [AGENTS.md](../../AGENTS.md)
- [release.md](./release.md) — when a change reaches `main`
- [definition-of-done.md](./definition-of-done.md)
