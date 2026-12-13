import { styleText } from "node:util";
import type { Action } from "./plan.js";

type Style = Parameters<typeof styleText>[0];

const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
export const paint = (style: Style, text: string) => (useColor ? styleText(style, text) : text);

export const log = {
  info: (msg: string) => console.log(msg),
  ok: (msg: string) => console.log(`${paint("green", "✓")} ${msg}`),
  warn: (msg: string) => console.log(`${paint("yellow", "!")} ${msg}`),
  fail: (msg: string) => console.error(`${paint("red", "✗")} ${msg}`),
  heading: (msg: string) => console.log(`\n${paint("bold", msg)}`),
  dim: (msg: string) => console.log(paint("dim", msg)),
};

const LABELS: Record<Action["kind"], { label: string; style: Style }> = {
  create: { label: "create", style: "green" },
  update: { label: "update", style: "cyan" },
  unchanged: { label: "same", style: "dim" },
  "skip-scaffold": { label: "keep", style: "dim" },
  edited: { label: "edited", style: "red" },
  unmanaged: { label: "conflict", style: "yellow" },
  delete: { label: "delete", style: "magenta" },
  "orphan-edited": { label: "left", style: "yellow" },
  invalid: { label: "invalid", style: "red" },
};

/** Prints one line per action. Unchanged and kept files are hidden unless verbose. */
export function printActions(actions: Action[], { verbose = false } = {}): void {
  for (const action of actions) {
    if (!verbose && (action.kind === "unchanged" || action.kind === "skip-scaffold")) continue;
    const { label, style } = LABELS[action.kind];
    const detail = "detail" in action && action.detail ? paint("dim", `  (${action.detail})`) : "";
    console.log(`  ${paint(style, label.padEnd(8))} ${action.target}${detail}`);
  }
}

export function countBy(actions: Action[]): Record<Action["kind"], number> {
  const counts = Object.fromEntries(Object.keys(LABELS).map((k) => [k, 0])) as Record<Action["kind"], number>;
  for (const a of actions) counts[a.kind] += 1;
  return counts;
}
