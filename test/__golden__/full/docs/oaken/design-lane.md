# Design lane — Ledgerly

Features with user-facing UI are designed in Figma before anyone builds them. The UI agent designs. A human approves. The PM grooms the approved design into Dev Ready. Developers build from the linked frames.

Who does what in general: [agent-roles.md](agent-roles.md). States and labels for all lanes: [linear-workflow.md](linear-workflow.md).

## Canonical Figma file

| | |
|---|---|
| File | [Ledgerly](https://www.figma.com/design/EXAMPLEFILEKEY/Ledgerly) |

All design work for Ledgerly goes in this one file. Do not create a new Figma file. Do not commit `.fig` files to the repo. The repo stores the URL and these conventions; the designs live in Figma.

## Labels

The PM applies exactly one of these to every feature **before it leaves Todo**.

| Label | Meaning |
|---|---|
| `needs-design` | Figma design is required before Dev Ready |
| `design-exempt` | No Figma work. Use for docs, infra, refactors with no UI change, small fixes to existing screens, and every `E2E:` child ticket |

## States

| State | Type | Meaning | Who moves it here |
|---|---|---|---|
| **Design Needed** | unstarted | `needs-design`; queued for the UI agent | PM |
| **Design Review** | started | Figma frames posted on the issue; waiting on a human | UI agent |
| **Design Approved** | unstarted | A human approved the design; queued for the PM Dev Ready groom | **Human only** |

These sit between **Todo** and **Dev Ready**. They must exist in Linear before the lane works. Linear MCP cannot create statuses; see [linear-setup.md](linear-setup.md) or run `pnpm dlx @oakendigital/standards linear-setup`.

**Only a human sets Design Approved.** No agent moves an issue from Design Review to Design Approved, and no agent moves a `needs-design` issue to Dev Ready without it.

## Flow

```text
Todo ──(PM design groom)──▶ Design Needed ──(UI agent)──▶ Design Review
      ──(human)──▶ Design Approved ──(PM dev groom)──▶ Dev Ready ──▶ Developer

Todo ──(design-exempt, PM dev groom)──▶ Dev Ready
```

## PM grooming passes

A `needs-design` feature gets two PM passes.

| Pass | Moves | The PM must |
|---|---|---|
| 1. Design groom | Todo → Design Needed | Write user-facing Requirements and enough Acceptance for a designer: who uses the screen, what they need to do, which states matter (empty, error, loading, permission denied). Apply `needs-design` |
| 2. Dev groom | Design Approved → Dev Ready | Confirm the Figma links on the issue cover every screen and state in Acceptance. Tighten Acceptance to match the approved design. Apply `needs-e2e` or `e2e-exempt` ([e2e.md](e2e.md)). Record the Statsig decision ([statsig.md](statsig.md)). Then set Dev Ready |

A `design-exempt` feature skips pass 1 and goes straight to the dev groom from Todo.

PM details: [agents/pm.md](agents/pm.md).

## Pages and artboards

### Page (canvas tab)

A page is a **major product section**, matching the app's main navigation or a distinct surface.

| Page | Use for |
|---|---|
| **Intro** | File orientation only. Never put feature screens here |
| **App shell** | Shared chrome: navigation, breadcrumbs, page heading row, global menus |
| One page per main nav section | Screens that belong to that section |
| **Auth** | Sign in, sign up, password reset, email verification |
| **Marketing** | Public site, if the product has one |
| One page per distinct surface | A separate experience with its own chrome, such as a customer portal or admin console |

Create a new page only when a ticket introduces a section or surface that does not exist yet. **Never create a page per Linear ticket.**

### Artboard (top-level frame)

An artboard is one **screen in one state** on its section's page.

- Add artboards to the existing section page.
- Name them `{Screen} / {state}`, for example `Project list / empty` or `Project detail / default`.
- Cover the states the ticket's Acceptance names. Typical states: `default`, `empty`, `loading`, `error`, `validation error`, `success`, `permission denied`.
- Design desktop first. Add other breakpoints only when the ticket asks.
- Reuse existing components and chrome. Search the file's components before drawing new ones. Prefer layouts that map to shadcn/ui components and the existing app shell ([stack.md](stack.md)).

## Posting the design on Linear

When the design is ready, the UI agent comments on the issue with the file, the page, and every artboard. Figma node ids look like `123:456`; in URLs write them as `123-456`.

```markdown
## Figma

- File: [Ledgerly](https://www.figma.com/design/EXAMPLEFILEKEY/Ledgerly)
- Page: <Section> — https://www.figma.com/design/EXAMPLEFILEKEY/Ledgerly?node-id=PAGE-ID
- Artboards:
  - <Screen> / default — https://www.figma.com/design/EXAMPLEFILEKEY/Ledgerly?node-id=FRAME-ID
  - <Screen> / empty — https://www.figma.com/design/EXAMPLEFILEKEY/Ledgerly?node-id=FRAME-ID
- Notes: <open questions, anything deliberately left out>
```

Also attach the page and artboard URLs as links on the issue, so they show in the sidebar:

| Linear MCP | Fallback |
|---|---|
| `save_comment` | `node scripts/oaken/linear.mjs comment EXM-123 --file figma.md` |
| `save_issue` with `links` | `node scripts/oaken/linear.mjs link EXM-123 <artboard-url> "<Screen> / <state>"` |
| `save_issue` with `state: "Design Review"` | `node scripts/oaken/linear.mjs move EXM-123 "Design Review"` |

How to reach Linear: [linear-access.md](linear-access.md).

## Implementing from the design

Developers working a `needs-design` issue build from the linked frames, not from memory or a screenshot.

1. Open every artboard linked on the issue.
2. If the Figma MCP server is available, call `get_design_context` on each linked node to get layout, spacing, tokens, and component names. Otherwise read the frames in Figma directly.
3. Map the design to existing components and tokens. Do not introduce a new layout system to match a frame exactly.
4. If the design is missing a state that Acceptance needs, or cannot be built as drawn, comment on the issue and ask. Do not invent a different design.

When the PR is open, the Developer comments on the issue with:

- The PR URL.
- Which artboards are implemented.
- Any deliberate differences from the design, and why.
- Screenshots of the implemented screens when the change is visual.

Developer details: [agents/dev.md](agents/dev.md). UI agent details: [agents/ui.md](agents/ui.md).
