# E2E lane (Playwright) — Ledgerly

Playwright covers user-visible flows end to end. It is a separate lane from unit tests. Developers ship features with unit tests. The Test Engineer writes Playwright afterwards, on its own ticket.

Who does what in general: [agent-roles.md](agent-roles.md). States and labels for all lanes: [linear-workflow.md](linear-workflow.md). Test Engineer details: [agents/test-engineer.md](agents/test-engineer.md). Personas: [e2e-personas.md](../e2e-personas.md).

## Who does what

| Role | E2E responsibility |
|---|---|
| **PM** | At the Dev Ready groom, label every feature `needs-e2e` or `e2e-exempt`. After a `needs-e2e` feature is Done, create its `E2E:` child ticket |
| **Developer** | Ship the feature with unit tests and stable `data-testid` selectors. **Never write Playwright** unless a human explicitly asks |
| **Test Engineer** | Pick up only `e2e` tickets. Write and run Playwright, open the PR, move the ticket to Done |
| **Human** | Decides when e2e becomes a required CI check |

## Labels

| Label | On | Meaning |
|---|---|---|
| `needs-e2e` | Feature | Needs a Playwright child after it is Done |
| `e2e-exempt` | Feature | No Playwright needed |
| `e2e` | E2E child | Playwright work; Test Engineer only |
| `e2e-complete` | Feature (optional) | Its E2E child is Done. The child's Done state is the source of truth |

### Choosing `needs-e2e` or `e2e-exempt`

| Apply | When the feature |
|---|---|
| `needs-e2e` | Changes a user-visible flow: sign in and sign up, onboarding, navigation, create/edit/delete screens, payments, permissions, anything a user clicks through |
| `e2e-exempt` | Is docs only, agent docs, a refactor with no UI or API contract change, or infrastructure that unit tests already cover |

If a feature reaches Done with neither label, the PM decides and labels it before creating a child.

## The E2E child ticket

When a `needs-e2e` feature is **Done**, the PM creates a child:

| Field | Value |
|---|---|
| Title | `E2E: EXM-123 — <short feature name>` |
| Parent | The feature issue |
| Labels | `e2e`, `design-exempt` |
| State | Dev Ready |
| Description | Which flows to cover, which personas to use ([e2e-personas.md](../e2e-personas.md)), and the parent's Acceptance |

| Linear MCP | Fallback |
|---|---|
| `save_issue` with `parentId`, `labels`, `state` | `node scripts/oaken/linear.mjs create --title "E2E: EXM-123 — <feature>" --description-file e2e.md --state "Dev Ready" --label e2e --label design-exempt --parent EXM-123` |

E2E children skip the design lane ([design-lane.md](design-lane.md)).

The Test Engineer branches from `uat`, implements the specs, and opens a PR into `uat`. When the child is Done, the Test Engineer may add `e2e-complete` to the parent.

## When Playwright runs

- **Not** in the Developer's verification path. Feature PRs pass on `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`.
- **Yes** on Test Engineer tickets, and when a human explicitly asks another agent.
- Do not block feature merges on e2e until the suite and its CI job are stable and a human makes the check required.

## What Developers provide

On a `needs-e2e` feature, the Developer makes the feature testable without writing the tests:

- Add `data-testid` to the elements a user flow needs: primary buttons, form fields, list rows, empty states, error messages.
- Name them `<area>-<thing>` or `<area>-<thing>-<id>`, for example `project-list`, `project-row-<id>`, `project-create-submit`.
- Keep existing test ids stable. Renaming one is a breaking change for the e2e suite; mention it on the issue.
- Cover the logic with unit tests as usual.

## Playwright conventions

| Item | Convention |
|---|---|
| Package | `@playwright/test` as a dev dependency |
| Config | `playwright.config.ts` at the repo root |
| Specs | `e2e/*.spec.ts` |
| Helpers | `e2e/helpers/` (sign-in, persona seeding, admin clients) |
| Fixtures | `e2e/fixtures/` (upload files, sample data) |
| Script | `test:e2e` → `playwright test` |
| App under test | `webServer` in the config starts `pnpm dev` and waits for `http://127.0.0.1:3000` |
| Base URL | `http://127.0.0.1:3000` by default |
| Browsers | Chromium by default. Install once per machine or VM: `pnpm exec playwright install --with-deps chromium` |

### Running locally

Run e2e locally first, against the local environment. That is the default gate.

```bash
pnpm install
supabase start                          # local auth and database at http://127.0.0.1:54321
pnpm exec playwright install --with-deps chromium   # once
pnpm test:e2e                           # whole suite
pnpm test:e2e e2e/<file>.spec.ts        # one file
pnpm test:e2e -g "<test name>"          # one test
```

Playwright must load local environment values, not a remote environment's. If cloud agent secrets point at a shared environment, make the Playwright config override them with local values so the app and the test helpers talk to the same database.

### Writing specs

- Select by `data-testid` or by role and accessible name. Avoid CSS classes and long text matches.
- One critical path per ticket, or a small focused set. No mega-suites.
- Start from a persona ([e2e-personas.md](../e2e-personas.md)) instead of signing up from scratch every time.
- Each test sets up its own data and does not depend on another test's leftovers.
- Use unique names per run (for example a run id in emails and record names) so parallel runs do not collide.
- Keep secrets out of the repo. Read them from `.env.local` or cloud agent secrets.

### Test harnesses

Some flows depend on third-party services or feature flags that tests cannot reach reliably. Stub them behind an explicit flag:

- Name harness flags `E2E_*` (or `NEXT_PUBLIC_E2E_*` when client code must read them).
- Turn them on only in the Playwright `webServer.env`.
- Keep the real code path under test as far as possible; stub only the external call.
- Write a spec for the "flag off" path when the flag hides a feature.
- **Never enable a harness in production.**

### Flaky tests

| Rule | Detail |
|---|---|
| Wait on state, not time | Use Playwright's auto-waiting assertions (`expect(locator).toBeVisible()`). No `waitForTimeout` |
| Retries in CI only | `retries: 0` locally, `retries: 2` in CI. A test that passes only on retry is flaky |
| Traces | `trace: "on-first-retry"` so failures in CI are debuggable |
| Quarantine, do not weaken | Mark a flaky test `test.fixme` with a link to a new `e2e` issue. Do not loosen its assertions to make it pass |
| Fix within a week | A quarantined test is a bug. The Test Engineer picks it up like any other `e2e` ticket |

### CI

E2E starts as a local and Test Engineer gate. When the suite is stable, add a CI job that installs browsers, starts the app against a disposable environment, and runs `pnpm test:e2e`. A human decides when that job becomes a required check on PRs into `uat`.

## Environments

| Environment | URL | Data | E2E use |
|---|---|---|---|
| Local | `http://127.0.0.1:3000` | Disposable. Resets are fine | **Default.** Run the full suite here. Destructive setup and resets allowed |
| UAT | UAT deployment | Shared test data used by humans | Read-mostly smoke runs with durable personas. Create data idempotently. Never wipe or reset |
| Production | `https://ledgerly.example.com` | Real customers | **Never run destructive e2e against production.** No personas, no seeding, no harnesses |

Keep environment values separate per target: site URL, auth redirect URLs, database keys, and third-party keys. A local run must never inherit a remote site URL, and a remote environment must never inherit production's.
