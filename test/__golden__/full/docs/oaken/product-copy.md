# Product copy and design surfaces

## Product copy (end-user voice)

Write for the people using Ledgerly, not for QA, PMs, or implementers.

| Do | Don't |
|---|---|
| Short labels and section titles | Process or domain lectures in body text |
| One plain sentence, only when it helps finish the task | Implementation jargon ("hydrate", "roll-up", "alias", table or field names) |
| Optional detail behind an **info icon with a tooltip** | Paragraphs explaining how the system works underneath |
| Clearer UI: better defaults, selection, empty states, affordances | Extra text because a surface is hard to discover |
| Error messages that say what happened and what to do next | Raw error codes, stack traces, or internal ids |

If a feature only makes sense after a long explanation, **stop and discuss the UX** on the ticket instead of shipping the explanation as UI copy.

Example:

- Wrong audience: "Variable roll-up: shared keys prompt once; distinct keys stay separate."
- Better: a heading "Shared variables", with an optional tooltip for power users.

## Design surfaces

The product has three surfaces. They share the brand tokens; they differ in rhythm and density.

| Surface | Feel | Density |
|---|---|---|
| **Marketing** (public pages) | Brand first; big type; one job per section | Sparse first screen: one headline, one supporting line, one call to action. No card grid above the fold |
| **Auth** (sign in, sign up, reset) | One centered card on a soft background | Generous padding; one task per screen |
| **App** (signed in) | Open canvas with card islands | Airy lists and cards; navigation and page headings stay consistent |

Rules:

- Use theme tokens from `src/app/globals.css` for color, radius, and spacing. Do not hard-code brand colors.
- Auth forms keep values on error ([forms.md](./forms.md)) and show errors in the destructive token color next to the field.
- Do not change navigation or page structure in a spacing or copy pass.
- Marketing animation is optional; respect `prefers-reduced-motion`.
- Project-specific brand rules (palette, logo, references) belong in the project's own docs.
- Tickets labeled `needs-design` follow the approved frames: [design-lane.md](./design-lane.md).

## Related

- [forms.md](./forms.md) · [stack.md](./stack.md) · [AGENTS.md](../../AGENTS.md)
