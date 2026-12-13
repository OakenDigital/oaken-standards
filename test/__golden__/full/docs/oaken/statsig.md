# Statsig — feature gates and experiments

Ledgerly uses [Statsig](https://www.statsig.com/) for:

| Tool | Use for |
|---|---|
| **Feature gate** | Dark launch: merge unfinished, user-visible work behind a gate that defaults to off |
| **Rollout** | Turn a gated feature on for internal users, a percentage, or targeted users after merge |
| **Experiment** | Measure competing copy, layouts, or flows; control is the current UX |

## Dark launch

`uat` must stay releasable. Unfinished, user-visible work merges behind a gate that defaults to off, instead of being held back or cherry-picked around a release.
Release flow: [release.md](./release.md).

- Name gates in `snake_case` (for example `new_onboarding_v1`).
- Code must behave correctly with the gate off. Keep migrations and APIs backward compatible while gated.
- A gate controls visibility, not permission. Server-side authorization still applies when the gate is on.
- Keep targeting (dates, segments, percentages) in the Statsig console, not hard-coded in app code.
- After a full rollout, remove the gate in a follow-up ticket.

## PM grooming

At every feature **Dev Ready** groom, the PM considers Statsig and **records the decision on the ticket**.
For `needs-design` tickets this happens after **Design Approved**, not at Design Needed.

| Decision | Choose when |
|---|---|
| **Gate** | The work must land on `uat` before users should see it. Name the gate (default off) in Acceptance |
| **Experiment** | Competing options are worth measuring. Name the experiment; control is the current UX |
| **Rollout** | The feature ships to internal users or a percentage first, then widens |
| **N/A** | Docs, infra with no user-visible surface, a bugfix behind existing UI, or already covered by a parent gate |

Every decision gets a one-line reason. The rule is to consider and record, not to add a gate by default.

Ticket subsection:

```md
## Statsig
- Decision: gate `example_feature` (default off) | experiment `example_test` | rollout | N/A — <one-line reason>
- Acceptance: wire the gate or experiment per docs/oaken/statsig.md; behavior is correct with it off
```

PM role: [agents/pm.md](./agents/pm.md).

## Keys

| Key | Where | Notes |
|---|---|---|
| `NEXT_PUBLIC_STATSIG_CLIENT_KEY` | Browser | Client SDK key (`client-…`). Publishable; safe in `NEXT_PUBLIC_*` |
| Server secret (`secret-…`) | Server only, if used | **Never** in Client Components or a `NEXT_PUBLIC_*` variable |

- Read the client key with a static name (`process.env.NEXT_PUBLIC_STATSIG_CLIENT_KEY`) so Next.js inlines it.
- If the key is unset, the app still boots and gates fall back to their code defaults.
- Use separate Statsig environments or keys for UAT and production in Vercel.
- Never hard-code a key in source.

## Wiring

- One Statsig provider wraps the App Router root layout.
- Pass the signed-in user id, and any custom fields used for targeting, on the Statsig user. Without them, targeting rules never match.
- Update the Statsig user when the identity changes (sign-in, sign-out) so gates re-evaluate without a full reload.
- Send custom fields as strings (`"true"`, not `true`); console rules compare strings.
- Unit tests mock the Statsig hooks; they never call Statsig.

## Related

- [AGENTS.md](../../AGENTS.md) · [stack.md](./stack.md)
- [linear-workflow.md](./linear-workflow.md)
