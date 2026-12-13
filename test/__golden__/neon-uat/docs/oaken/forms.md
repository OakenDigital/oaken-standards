# Forms — keep values on error

## Rule

**Never clear what the user typed when a submit fails.** This covers validation errors and server or action errors, on every form: sign-in, sign-up, settings, and every create or edit screen.

Success paths may redirect or reset as usual.

## Why

React 19 resets uncontrolled fields after a Server Action returns, including when it returns an error. Showing an error while wiping the form forces the user to start again.

## Pattern

1. **Prefer controlled fields** (`value` + `onChange` with local state). React's post-action reset does not clear React state.
2. **Return safe values from the action.** On every failure, return the submitted values the form needs to re-fill, next to the errors.
3. **Adopt returned values in the form.** When the action returns `values`, sync them into local state during render (not in `useEffect`). A small shared hook, for example `useActionField` in `src/lib/forms/`, keeps this the same everywhere.
4. **Never echo passwords or secrets.** Do not return them from the action. Keep password fields in local `useState` only.

```ts
// Server Action, failure path
return {
  fieldErrors,
  values: { name: String(formData.get("name") ?? ""), email: String(formData.get("email") ?? "") },
};
```

```tsx
const [email, setEmail] = useActionField(state.values?.email);
<input name="email" value={email} onChange={(e) => setEmail(e.target.value)} />
```

```tsx
// Password: controlled locally, never in action state
const [password, setPassword] = useState("");
<input name="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
```

## Do and don't

| Do | Don't |
|---|---|
| Keep fields controlled, or return `values` and re-bind them, on every error | Return only `{ error }` and leave inputs empty |
| Use controlled state for complex editors (line items, repeaters) | Echo passwords, tokens, or payment details in `values` |
| Show field errors next to the field and keep focus near the problem | Call `form.reset()` on error |

## Related

- React issue on forms resetting after actions: [facebook/react#29034](https://github.com/facebook/react/issues/29034)
- [product-copy.md](./product-copy.md) · [stack.md](./stack.md) · [AGENTS.md](../../AGENTS.md)
