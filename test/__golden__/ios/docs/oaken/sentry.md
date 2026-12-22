# Sentry — error reporting

Sentry is the standard for reporting unexpected errors in Trail Notes.

## Rules

1. **Unexpected failures are never silent.** In a `catch` (or equivalent), report the error and then rethrow, or return a typed error the UI handles. No silent `catch` for bugs.
2. **Report through one helper.** Use the project helper (for example `ErrorReporter.report(_:context:)` in `App/Services/ErrorReporter.swift`) or `SentrySDK.capture(error:)`. Do not log-and-forget with `print`.
3. **Expected errors stay user-facing only.** Bad input, failed validation, denied auth, and missing fields get a user message, not a Sentry event, unless they point to a bug.
4. **Tag events.** Add the tenant id (for example `organization_id`) and the route or action name when known. Use the user id, not the email.
5. **No secrets or sensitive PII.** Never send passwords, API keys, tokens, magic links, webhook signing secrets, or payment details in tags, extras, or messages.
6. **Services** capture unexpected failures before showing the user a generic message.
7. **The app launches without a DSN.** Local and test runs may leave `SENTRY_DSN` empty. Unit tests swap the reporter for a test double; they never need a live Sentry project.

## Helper pattern

Keep the reporter thin and behind a protocol, so features and tests do not depend on Sentry directly.

```swift
import Sentry

protocol ErrorReporting: Sendable {
    func report(_ error: any Error, context: [String: String])
}

struct SentryErrorReporter: ErrorReporting {
    static func start() {
        guard let dsn = AppConfig.value("SENTRY_DSN") else { return }
        SentrySDK.start { options in
            options.dsn = dsn
            options.sendDefaultPii = false
        }
    }

    func report(_ error: any Error, context: [String: String] = [:]) {
        SentrySDK.capture(error: error) { scope in
            for (key, value) in context { scope.setTag(value: value, key: key) }
        }
    }
}
```

Call `SentryErrorReporter.start()` once in the `App` initializer. Tag the tenant id and screen name when known; set the user with an id only (`SentrySDK.setUser(User(userId: id))`).

## SDK setup (iOS)

| Step | Where |
|---|---|
| Add `https://github.com/getsentry/sentry-cocoa` (product `Sentry`) with a `from:` version | `project.yml` → `packages` and the app target's `dependencies` |
| `SENTRY_DSN` build setting, copied into `Info.plist` | `Config/*.xcconfig`, `project.yml` |
| Upload debug symbols (dSYMs) from the release pipeline | CI or Xcode Cloud, with `SENTRY_AUTH_TOKEN` as a CI secret. **Never** in the repo or the app |

## Env

| Variable | Where | Notes |
|---|---|---|
| `SENTRY_DSN` | App, through `Config/Local.xcconfig` | DSN is public by design; it ships in the app bundle |
| `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT` | CI only | dSYM upload. Never in the app or an `.xcconfig` file |

## Related

- [AGENTS.md](../../AGENTS.md) · [agents/dev.md](./agents/dev.md)
- [stack.md](./stack.md)
