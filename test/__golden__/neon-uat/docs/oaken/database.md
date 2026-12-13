# Database — Pitchside

SQLite locally and in tests. Neon Postgres in UAT and production. Stack overview: [stack.md](./stack.md).

## Environments

| Environment | Database | How it is selected | App URL |
|---|---|---|---|
| Local | SQLite file (gitignored) | `DATABASE_URL` and `POSTGRES_URL` unset | `http://127.0.0.1:3000` |
| Tests | SQLite (file or in-memory) | Test setup; never a hosted URL | — |
| UAT | Neon Postgres | `DATABASE_URL` or `POSTGRES_URL` in Vercel for the UAT environment | `https://uat.pitchside.example.com` |
| Production | Neon Postgres | `DATABASE_URL` or `POSTGRES_URL` in Vercel for Production | `https://pitchside.example.com` |

UAT and production use separate Neon databases. Never point one at the other's data.

## Rules

- **Do not add a Supabase project** or Supabase packages for this app.
- **Do not deploy the SQLite file.** Vercel's filesystem is read-only and not shared between instances. Keep the file gitignored and out of the build output.
- **Never commit a database URL**, including in `.env.example`, tests, fixtures, or docs. Hosted URLs live in Vercel project settings; local overrides live in `.env.local`.
- Tests run against SQLite only. A test that needs a hosted database is a bug.
- Database access stays in server-only code. Never import the client into Client Components.

## Migrations

Schema changes are committed migration files, applied by the project's migration tool. The project's `AGENTS.md` names the tool and its commands.

- One change per migration, named for what it does.
- Never edit a migration that has run in UAT or production. Add a new one.
- The same migrations must run on SQLite and Postgres. Stick to features both support, or keep dialect-specific steps explicit in the tool's config.
- Watch the common differences: booleans, timestamps and time zones, JSON columns, auto-increment ids, and case sensitivity in `LIKE`.

| Target | When |
|---|---|
| Local | Run migrations after pulling or adding one; recreate the local file if it is out of sync |
| Tests | Test setup applies all migrations to a fresh SQLite database |
| UAT | After the PR merges into `uat` |
| Production | After the change reaches `main` |

Know whether your deploy runs migrations. If it does not, someone must apply them by hand after merge. Either way, a PR that adds a migration says so in its body, with the file names and where they still need to run.

## Access control

There is no row level security in this stack. Server code is the only guard.

- Check the signed-in user's permission in every Server Action and Route Handler before reading or writing.
- If the app has tenants, every business table has a tenant id and every query filters by it. Put that filter in shared data-access helpers, not in each caller.
- Add tests that a user cannot read or change another tenant's rows.

## Related

- [stack.md](./stack.md) · [AGENTS.md](../../AGENTS.md)
- [release.md](./release.md)
- [definition-of-done.md](./definition-of-done.md)
