# Stack — Trail Notes

A native iPhone app in Swift and SwiftUI. Project-specific services are listed in [AGENTS.md](../../AGENTS.md).

| Layer | Choice |
|---|---|
| Language | Swift 6 (Swift 6 language mode, strict concurrency) |
| UI | SwiftUI and Observation (`@Observable`): [ios-ui.md](./ios-ui.md) |
| Project | XcodeGen: `project.yml` is the source of truth; the `.xcodeproj` is generated |
| Dependencies | Swift Package Manager only |
| Minimum iOS | 26.0 |
| Backend | Supabase via [supabase-swift](https://github.com/supabase/supabase-swift) |
| Unit tests | Swift Testing (`import Testing`) |
| UI tests | XCUITest |
| Lint and format | SwiftLint, SwiftFormat |
| Distribution | TestFlight, then the App Store |
| Errors | Sentry: [sentry.md](./sentry.md) |
| Feature gates and experiments | Statsig: [statsig.md](./statsig.md) |

Builds need a Mac with Xcode. Cloud agents for this repo run on macOS (see `.cursor/environment.json`).

## Project file

- Edit `project.yml`, then run `scripts/oaken/ios.sh generate`. Never hand-edit or commit `TrailNotes.xcodeproj`; it is rebuilt from `project.yml` and gitignored.
- The one file inside the project that is committed is `Package.resolved`, so every machine builds the same package versions. Commit it whenever it changes.
- Add packages under `packages:` in `project.yml` with a version rule (`from:` or `exactVersion:`), never a branch.
- Add files by creating them under `App/`, `AppTests/` or `AppUITests/` and regenerating. Folder structure is the project structure.
- Bundle ID: `com.oakendigital.trailnotes`. Version numbers live in `project.yml`: `MARKETING_VERSION` (what users see) and `CURRENT_PROJECT_VERSION` (build number).

## Layout

```text
App/
  App.swift              # @main entry point
  ContentView.swift      # root view
  AppConfig.swift        # reads build settings from Info.plist
  Features/<Feature>/    # one folder per feature: views, models, services
  Assets.xcassets/
AppTests/                # Swift Testing unit tests
AppUITests/              # XCUITest UI tests
Config/                  # .xcconfig build settings
scripts/oaken/ios.sh     # build, test, lint, run (managed by Oaken Standards)
```

## Code

- Swift 6 language mode with complete concurrency checking. Fix concurrency warnings; do not silence them with `@unchecked Sendable` or `nonisolated(unsafe)` unless the PR explains why it is safe.
- State lives in `@Observable` model classes marked `@MainActor`. Views stay small and read state; they do not fetch or store data themselves.
- Use `async`/`await` and structured concurrency. No Combine and no completion handlers in new code.
- Pass dependencies in through initializers or the SwiftUI `Environment`, behind a protocol, so tests can swap them. No global singletons other than app-level services created in `App.swift`.
- Handle errors where the user can act on them. Show a plain message and keep what the user entered; never show raw error text or codes.
- No force unwraps (`!`) or `try!` outside tests and previews.
- Every view has a `#Preview`.

## Build settings and secrets

Settings that differ per machine or environment are build settings, not code:

1. `Config/Base.xcconfig` (committed) declares every key with an empty value and includes `Local.xcconfig`.
2. `Config/Local.xcconfig` (gitignored) holds the real values. Create it from `Config/Local.example.xcconfig`, or run `scripts/oaken/ios.sh config` to write it from environment variables (that is how cloud agents get their secrets).
3. `project.yml` copies each key into `Info.plist`, and `AppConfig.value("KEY")` reads it at runtime.

In `.xcconfig` files `//` starts a comment, so write URLs as `https:/$()/example.com`. `ios.sh config` does this for you.

**Everything in the app bundle is public.** Only publishable keys go in build settings. Secret keys, service-role keys and signing material never go in the repo or the app; anything that needs a secret runs on a server.

## Environment variables

Each one is a build setting with the same name: set it in `Config/Local.xcconfig`, or as a cloud agent secret that `ios.sh config` writes there.

| Variable | Purpose |
|---|---|
| `SUPABASE_URL` | Supabase API URL; build setting in Config/Local.xcconfig, read from Info.plist |
| `SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (sb_publishable_…); ships in the app bundle |
| `SENTRY_DSN` | Sentry DSN the app reports to; ships in the app bundle |
| `STATSIG_CLIENT_KEY` | Statsig client SDK key (publishable); ships in the app bundle |

## Supabase

- Create one `SupabaseClient` in an app-level service from `AppConfig.value("SUPABASE_URL")` and `AppConfig.value("SUPABASE_PUBLISHABLE_KEY")`, and pass it to features. Never create clients inside views.
- The app only ever uses the publishable key. Row Level Security protects every table; a table without RLS is readable by anyone with the app.
- The SDK stores the auth session in the Keychain. Do not copy tokens into `UserDefaults` or files.
- Database migrations and Edge Functions live with the backend, not in the app. Old app versions stay installed for months, so backend changes must keep working for every app version still in use.

## Tests

- Unit tests use Swift Testing: `@Test`, `#expect`, `#require`. Test models and services, not SwiftUI layout.
- UI tests use XCUITest for the flows users depend on. Find elements by accessibility identifier (`.accessibilityIdentifier("…")`), not by visible text.
- Tests never call the network or a live backend. Swap services for test doubles through their protocols.
- Bug fixes start with a failing test.

## Verify before PR

```bash
scripts/oaken/ios.sh lint
scripts/oaken/ios.sh test
```

`ios.sh` picks an available iPhone simulator. Set `OAKEN_IOS_SIMULATOR` to a simulator name or UDID to choose one. For UI changes, run the app with `scripts/oaken/ios.sh run`, capture `scripts/oaken/ios.sh screenshot`, and attach the screenshot to the PR.

## Shipping

- Builds go to TestFlight for testing, then to App Review. Uploading builds, App Store Connect settings and submitting for review are done by a human. Agents prepare the change and the release notes.
- Signing uses automatic signing with team `ABCDE12345`. Certificates, profiles and App Store Connect API keys never go in the repo.
- Bump `CURRENT_PROJECT_VERSION` for every upload and `MARKETING_VERSION` for every release.

## Related

- [AGENTS.md](../../AGENTS.md)
- [ios-ui.md](./ios-ui.md)
- [definition-of-done.md](./definition-of-done.md)
- [release.md](./release.md)
