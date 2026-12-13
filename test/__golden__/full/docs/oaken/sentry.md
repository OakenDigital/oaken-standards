# Sentry — error reporting

Sentry is the standard for reporting unexpected errors in Ledgerly.

## Rules

1. **Unexpected failures are never silent.** In a `catch` (or equivalent), report the error and then rethrow, or return a typed error the UI handles. No silent `catch` for bugs.
2. **Report through one helper.** Use the project helper (for example `reportException` in `src/lib/sentry/report.ts`) or `Sentry.captureException`. Do not log-and-forget with `console.error`.
3. **Expected errors stay user-facing only.** Bad input, failed validation, denied auth, and missing fields get a user message, not a Sentry event, unless they point to a bug.
4. **Tag events.** Add the tenant id (for example `organization_id`) and the route or action name when known. Use the user id, not the email.
5. **No secrets or sensitive PII.** Never send passwords, API keys, tokens, magic links, webhook signing secrets, or payment details in tags, extras, or messages.
6. **Server Actions and API routes** capture unexpected failures before returning a generic error or `500`.
7. **The app boots without a DSN.** Local and test runs may leave the DSN empty. Unit tests mock `@sentry/nextjs` or the report helper; they never need a live Sentry project.

## Helper pattern

Keep the helper thin: map the app context to Sentry tags and the user, then call `captureException`.

```ts
import * as Sentry from "@sentry/nextjs";

export type ReportContext = {
  tenantId?: string | null;
  userId?: string | null;
  route?: string | null;
  tags?: Record<string, string>;
  extra?: Record<string, unknown>; // non-sensitive only
};

export function reportException(error: unknown, context: ReportContext = {}): string {
  const tags: Record<string, string> = { ...context.tags };
  if (context.tenantId) tags.tenant_id = context.tenantId;
  if (context.route) tags.route = context.route;

  return Sentry.captureException(error, {
    tags: Object.keys(tags).length ? tags : undefined,
    user: context.userId ? { id: context.userId } : undefined,
    extra: context.extra,
  });
}
```

Use the project's real tenant column name for the tag (for example `organization_id`) so events can be filtered by tenant.

```ts
try {
  await doWork();
} catch (error) {
  reportException(error, { tenantId, userId, route: "/api/example" });
  return { error: "Something went wrong. Try again." };
}
```

## SDK layout (Next.js)

| File | Role |
|---|---|
| `src/instrumentation-client.ts` | Browser `Sentry.init` |
| `src/sentry.server.config.ts` | Node server `Sentry.init` |
| `src/sentry.edge.config.ts` | Edge runtime `Sentry.init` |
| `src/instrumentation.ts` | Loads the server and edge configs; `onRequestError` |
| `src/app/global-error.tsx` | Global error boundary; calls `captureException` |
| `next.config.ts` | `withSentryConfig`; uploads source maps when the auth token is set |

## Env

| Variable | Where | Notes |
|---|---|---|
| `NEXT_PUBLIC_SENTRY_DSN` | Browser and server | DSN is public by design |
| `SENTRY_DSN` | Server and edge | Optional separate DSN; falls back to `NEXT_PUBLIC_SENTRY_DSN` |
| `SENTRY_AUTH_TOKEN` | CI and build only | Source map upload. **Never** in the client or a `NEXT_PUBLIC_*` variable |
| `SENTRY_ORG`, `SENTRY_PROJECT` | CI and build only | Optional; needed with the auth token for source map upload |

## Related

- [AGENTS.md](../../AGENTS.md) · [agents/dev.md](./agents/dev.md)
- [stack.md](./stack.md)
