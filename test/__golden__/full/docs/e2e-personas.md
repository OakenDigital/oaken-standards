# E2E personas — Ledgerly

This file belongs to the project. Oaken Standards created it once and will not change it. Fill in the TODOs and keep it current as the product grows.

Lane rules and Playwright conventions: [oaken/e2e.md](oaken/e2e.md). Test Engineer role: [oaken/agents/test-engineer.md](oaken/agents/test-engineer.md).

## Why personas

Think in **states**, not one shared test user. Each persona is a user in a known state: how far through setup they are, which role they have, and what data they own. Specs start from a persona instead of signing up from scratch every time, so a test about step five does not replay steps one to four.

Each persona has a stable id, an email pattern, and a seed helper that creates it.

## Persona ladder

The ladder goes from "nobody" to "everything set up". Replace the TODOs with this product's real states. Delete rungs that do not apply; add rungs where the product has more setup steps.

| Id | State | What specs use it for |
|---|---|---|
| **A0** | Anonymous visitor. Not signed in, no account | Public pages, sign up, sign in, redirects for protected pages |
| **A1** | New account. Signed in, onboarding not done | Onboarding and first-run screens. TODO: list the onboarding steps |
| **A2** | Onboarded, empty workspace. No data yet | Empty states and "create your first …" paths. TODO: name the main records |
| **A3** | Has core data. TODO: e.g. some records created, none completed | Lists, detail pages, edit and delete |
| **A4** | Has data in later states. TODO: e.g. records completed, paid, archived | History, status badges, reports |
| **A5** | Setup complete. Every setup step done | Happy-path chrome; no setup prompts showing |

### Roles

If the product has roles inside a workspace, add a persona per role on top of a filled workspace (usually A5).

| Id | Role | What specs use it for |
|---|---|---|
| **R1** | TODO: owner or admin | Settings, member management, destructive actions |
| **R2** | TODO: standard member | Everyday work; cannot reach admin settings |
| **R3** | TODO: read-only or guest | Sees data; every write action is hidden or denied |
| **X1** | Member of a **different** workspace | Cannot see or change the first workspace's data |

### Platform

| Id | State | What specs use it for |
|---|---|---|
| **P0** | Platform admin (an operator of Ledgerly, not a customer). TODO: how admin is granted | Admin-only pages and tools. Customers must never see them |

## Naming

| Item | Pattern |
|---|---|
| Email, per-run (local and CI) | `e2e.<id>.<runId>@example.com`, e.g. `e2e.a2.k3f9@example.com` |
| Email, durable (shared test environment) | `e2e.<id>@example.com`. Passwords live in secrets only |
| Workspace or org name | `E2E <ID> <runId>`, so test data is obvious in database tools |
| Record names | Prefix with the persona id and run id |

TODO: confirm the email domain. Use one that cannot receive real mail, or a test inbox the team controls.

## Seed strategy

One idempotent helper per persona, for example `ensurePersona("A2")` in `e2e/helpers/personas.ts`. It finds or creates the user and everything that persona's state needs. Running it twice creates nothing new.

- Seed with an admin or service client that bypasses access rules, so setup is fast. Specs that test access rules still go through the app as the persona.
- Use stable keys (email, workspace name) so re-runs find existing rows.
- Build each rung from the one below it: `A3` calls `ensurePersona("A2")`, then adds data.
- Stub third-party services with test harnesses ([oaken/e2e.md](oaken/e2e.md#test-harnesses)).

TODO: list the helpers once they exist, and which tables or services each one touches.

### Where seeds run

| Environment | Seed approach | Reset |
|---|---|---|
| Local | Fresh per run. Per-run emails | Destructive resets are fine |
| UAT | Durable personas with fixed emails, created idempotently. TODO: decide whether to keep durable personas here at all | **Never wipe.** Humans share this data |
| Production | **None.** No personas, no seeding, no e2e | — |

## Secrets

| Secret | Where it lives |
|---|---|
| Persona passwords (durable) | Cloud agent secrets and the team password manager. Never in the repo |
| Admin or service key used by seed helpers | `.env.local` locally; cloud agent secrets in the cloud. Never in client code |
| TODO: other test-only keys | TODO |

## Open questions

TODO: record decisions here as they are made, for example which personas are durable, which third-party services get harnesses, and when e2e becomes a required check.
