# iOS UI — Trail Notes

How screens are built in Trail Notes. Architecture and tooling are in [stack.md](./stack.md).

## Start from the system

- Follow Apple's [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines). Use system components (`NavigationStack`, `List`, `Form`, `TabView`, sheets, `ContentUnavailableView`) before building custom ones.
- Use SF Symbols for icons, and semantic colors and fonts (`.primary`, `.secondary`, `.body`, `.headline`). Brand colors live in `Assets.xcassets` with light and dark variants.
- No fixed font sizes and no fixed heights around text. Layouts must work at the largest Dynamic Type size.
- Screens follow the approved design in [Trail Notes](https://www.figma.com/design/abc123/Trail-Notes). When the design and the system component disagree on details, use the system behavior and note it in the PR.

## Accessibility

- Every control has a label VoiceOver can read. Icon-only buttons use `Label("Delete", systemImage: "trash")` or `.accessibilityLabel`.
- Controls the UI tests use get an `.accessibilityIdentifier`.
- Tap targets are at least 44×44 points.
- Information is never shown by color alone.

## Forms

- Keep what the user typed when validation or a request fails. Never clear a form on error.
- Show errors next to the field, in plain words, and say how to fix it.
- Use the right keyboard and content type (`.keyboardType`, `.textContentType`) so AutoFill and passwords work.
- Never log or echo passwords.

## Copy

- Write for the person using the app: short, plain, no implementation details.
- Buttons say what they do ("Save changes", not "OK").
- Empty, loading and error states each have a message. Put longer help behind an info button, not on the screen.

## States

Every screen that loads data handles loading, empty, error and offline. Previews show each state.
