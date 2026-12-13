# Stack — Pitchside

Next.js with SQLite locally and Neon Postgres in hosted environments. **This project does not use Supabase.** Project-specific services are listed in [AGENTS.md](../../AGENTS.md).

| Layer | Choice |
|---|---|
| Package manager | pnpm |
| App | Next.js App Router |
| Database | SQLite locally and in tests; Neon Postgres in UAT and production: [database.md](./database.md) |
| UI | Tailwind CSS, shadcn/ui, shadcndesign Pro Blocks |
| Unit tests | Vitest |
| End-to-end tests | Playwright |
| Hosting | Vercel |

## Database access

- All database access goes through one server-only module that picks the driver: Neon when `DATABASE_URL` or `POSTGRES_URL` is set, SQLite otherwise.
- Never import the database client into Client Components.
- Do not add a Supabase project or Supabase client packages.
- Never commit a database URL. Hosted URLs live in Vercel project settings; a local override lives in `.env.local`.

`NEXT_PUBLIC_SITE_URL` is `http://127.0.0.1:3000` locally, `https://uat.pitchside.example.com` in UAT, and `https://pitchside.example.com` in production.

## Package manager

- **pnpm only.** Commit `pnpm-lock.yaml`. Never commit `package-lock.json` or `yarn.lock`.
- Pin pnpm with the `packageManager` field in `package.json` and run `corepack enable` once per machine.
- Use `pnpm add`, `pnpm dlx`, and `pnpm <script>`. Do not use `npm install` or `npx`.
- CI and cloud agents install with `pnpm install --frozen-lockfile`.

## Front end

| Piece | Standard |
|---|---|
| Framework | Next.js App Router (`src/app/`) |
| Styling | Tailwind CSS with theme tokens in `src/app/globals.css`; no hard-coded colors when a token exists |
| Components | shadcn/ui primitives in `src/components/ui/` plus [shadcndesign Pro Blocks](https://www.shadcndesign.com/pro-blocks) |
| Forms | Keep user input on errors: [forms.md](./forms.md) |
| Copy and layout density | [product-copy.md](./product-copy.md) |

### shadcn and Pro Blocks

When you add or change UI (layouts, sidebars, nav, forms, dashboards):

1. **Check Pro Blocks first.** If a block fits, add it with `pnpm dlx shadcn@latest add @shadcndesign/<block>`. The `@shadcndesign` registry is configured in `components.json`.
2. **Wire it to app data.** Adapt the block to the real user, tenant, and routes. Do not rebuild it from scratch.
3. **Reuse block pieces.** Extend or wrap components already added under `src/components/pro-blocks/` instead of duplicating them.
4. **Fall back to primitives.** When no block fits, build from the existing components in `src/components/ui/`.

Rules:

- Do not re-run `shadcn init`. The project is already configured.
- Treat `src/components/ui/` as generated. Do not hand-edit it unless the change is a deliberate theme change.
- For navigation that looks like a button, use Next.js `Link` with `buttonVariants`.
- The Pro Blocks license key `SHADCNDESIGN_LICENSE_KEY` lives in `.env.local` only. Never commit it, never prefix it with `NEXT_PUBLIC_`, and never add it to Vercel.

## Secrets and the client

- Server-only secrets never import into Client Components (`"use client"` files) or anything they import.
- Only `NEXT_PUBLIC_*` variables reach the browser. Never put a secret in a `NEXT_PUBLIC_*` variable.
- Put `import "server-only";` at the top of modules that read secrets, so a client import fails the build.
- Read `NEXT_PUBLIC_*` values with a static name (`process.env.NEXT_PUBLIC_EXAMPLE`). Next.js does not inline dynamic lookups like `process.env[name]`.
- Real values go in `.env.local` (gitignored), Vercel project settings, and the cloud agent secrets settings. `.env.example` lists names with empty or local-only values.

## Environment variables

Declared by the enabled Oaken modules. Projects may add their own below this list in `.env.example`.

| Variable | Browser | Required | Module | Notes |
|---|---|---|---|---|
| `LINEAR_API_KEY` | No, server only | No | `core` | Fallback when Linear MCP is unavailable (cloud agents, CI). Never commit. |
| `DATABASE_URL` | No, server only | No | `stack-nextjs-neon` | Neon Postgres URL in UAT/production; unset locally to use SQLite |
| `POSTGRES_URL` | No, server only | No | `stack-nextjs-neon` | Alternative to DATABASE_URL (set by Vercel's Neon integration); unset locally |
| `NEXT_PUBLIC_SITE_URL` | Yes | Yes | `stack-nextjs-neon` | Public site URL for links |

## Tests

| Kind | Tool | Owner |
|---|---|---|
| Unit and component | Vitest | Developer, on every feature ticket |
| End-to-end | Playwright | Developer, for critical paths the ticket touches |

- Add or update Vitest tests for every behavior you change.
- No coverage threshold is configured for this project. Exclude generated `src/components/ui/**` if you add one.
- Unit tests mock external services. They must not need network access, hosted databases, or real keys.
- Run the Playwright specs for the flows you changed before opening the PR.

## Deploys

Vercel deploys the app from git.

| Branch | Deploys to |
|---|---|
| `main` | Production (https://pitchside.example.com) |
| `uat` | UAT (https://uat.pitchside.example.com) |
| Any other branch | Vercel preview URL |

- A deploy ships app code only. Database schema changes are a separate step: [database.md](./database.md#migrations).
- If the repo uses Vercel CI, only Turborepo tasks tagged `ci` in `turbo.json` run on push. Keep `build`, Playwright, and long-running scripts out of those tags.

## Verify before a PR

Run from the package root:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

## Related

- [AGENTS.md](../../AGENTS.md)
- [database.md](./database.md) · [forms.md](./forms.md) · [product-copy.md](./product-copy.md)
- [definition-of-done.md](./definition-of-done.md)
