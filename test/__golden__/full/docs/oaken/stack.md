# Stack — Ledgerly

The Oaken default stack. Project-specific services (email, payments, and so on) are listed in [AGENTS.md](../../AGENTS.md).

| Layer | Choice |
|---|---|
| Package manager | pnpm |
| App | Next.js App Router |
| Auth and database | Supabase (Postgres, Auth, RLS): [supabase.md](./supabase.md) |
| UI | Tailwind CSS, shadcn/ui, shadcndesign Pro Blocks |
| Unit tests | Vitest |
| End-to-end tests | Playwright |
| Hosting | Vercel |
| Errors | Sentry: [sentry.md](./sentry.md) |
| Feature gates and experiments | Statsig: [statsig.md](./statsig.md) |
| API docs | `docs/api/` and Postman: [postman.md](./postman.md) |

## Supabase clients

SSR clients live in `src/lib/supabase/`:

| Client | Key | Use from |
|---|---|---|
| Browser | Publishable key | Client Components |
| Server | Publishable key + user session cookies | Server Components, Server Actions, Route Handlers |
| Proxy / middleware | Publishable key | Session refresh and route protection |
| Admin | Secret key; **bypasses RLS** | Trusted server-only code. Never import it into client code |

Prefer the user-scoped server client for tenant data so RLS applies. Use the admin client only for the cases listed in [supabase.md](./supabase.md#secret-key-client).

## Env naming

| Use | Never use |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | — |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`) | `NEXT_PUBLIC_SUPABASE_ANON_KEY` or any legacy `ANON` name |
| `SUPABASE_SECRET_KEY` (`sb_secret_…`), server only | `SUPABASE_SERVICE_ROLE_KEY` or any legacy service-role name |
| `NEXT_PUBLIC_SITE_URL` | Hard-coded hosts for auth redirects and links |

`NEXT_PUBLIC_SITE_URL` is `http://127.0.0.1:3000` locally, and `https://ledgerly.example.com` in production.

The local Supabase MCP server (`http://127.0.0.1:54321/mcp`) belongs in Cursor MCP config (`.cursor/mcp.json` or user settings), **not** in `.env` files.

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
| Design source | Figma frames on the ticket: [design-lane.md](./design-lane.md) |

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
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Yes | `stack-nextjs-supabase` | Supabase API URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Yes | `stack-nextjs-supabase` | Supabase publishable key (sb_publishable_…) |
| `SUPABASE_SECRET_KEY` | No, server only | Yes | `stack-nextjs-supabase` | Supabase secret key (sb_secret_…); server only |
| `NEXT_PUBLIC_SITE_URL` | Yes | Yes | `stack-nextjs-supabase` | Public site URL for auth redirects and links |
| `NEXT_PUBLIC_SENTRY_DSN` | Yes | No | `sentry` | Sentry DSN for the browser |
| `SENTRY_DSN` | No, server only | No | `sentry` | Sentry DSN for the server |
| `SENTRY_AUTH_TOKEN` | No, server only | No | `sentry` | Source map upload only; CI/server, never the client |
| `SENTRY_ORG` | No, server only | No | `sentry` | Source map upload only; Sentry organization slug |
| `SENTRY_PROJECT` | No, server only | No | `sentry` | Source map upload only; Sentry project slug |
| `NEXT_PUBLIC_STATSIG_CLIENT_KEY` | Yes | No | `statsig` | Statsig client SDK key (publishable) |

## Tests

| Kind | Tool | Owner |
|---|---|---|
| Unit and component | Vitest | Developer, on every feature ticket |
| End-to-end | Playwright | Test Engineer lane: [e2e.md](./e2e.md) |

- Add or update Vitest tests for every behavior you change.
- Coverage: `pnpm test:coverage` must meet **80%** on `src/**`. Generated `src/components/ui/**` is excluded.
- Unit tests mock external services. They must not need network access, hosted databases, or real keys.
- Playwright is not part of the Developer's default path. Write e2e specs only on `e2e` tickets or when a human asks.

## Deploys

Vercel deploys the app from git.

| Branch | Deploys to |
|---|---|
| `main` | Production (https://ledgerly.example.com) |
| `uat` | UAT |
| Any other branch | Vercel preview URL |

- A deploy ships app code only. Database schema changes are a separate step: [supabase.md](./supabase.md#migrations).
- If the repo uses Vercel CI, only Turborepo tasks tagged `ci` in `turbo.json` run on push. Keep `build`, Playwright, and long-running scripts out of those tags.

## Verify before a PR

Run from the package root:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:coverage
```

## Related

- [AGENTS.md](../../AGENTS.md)
- [supabase.md](./supabase.md) · [forms.md](./forms.md) · [product-copy.md](./product-copy.md)
- [definition-of-done.md](./definition-of-done.md)
- [e2e.md](./e2e.md)
