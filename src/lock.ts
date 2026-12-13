import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { LOCK_FILE } from "./paths.js";

const LockEntrySchema = z.discriminatedUnion("class", [
  z.object({ class: z.literal("managed"), module: z.string(), sha256: z.string() }).strict(),
  z
    .object({ class: z.literal("block"), module: z.string(), blocks: z.record(z.string(), z.string()) })
    .strict(),
  z.object({ class: z.literal("scaffold"), module: z.string() }).strict(),
]);

const LockSchema = z
  .object({
    version: z.string(),
    modules: z.array(z.string()),
    files: z.record(z.string(), LockEntrySchema),
  })
  .strict();

export type Lock = z.infer<typeof LockSchema>;
export type LockEntry = z.infer<typeof LockEntrySchema>;

export function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}

/** Hash for block content; ignores leading/trailing whitespace so blank-line tweaks are not edits. */
export function blockHash(content: string): string {
  return sha256(content.trim());
}

export function readLock(cwd: string): Lock | undefined {
  const file = path.join(cwd, LOCK_FILE);
  if (!existsSync(file)) return undefined;
  const parsed = LockSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
  if (!parsed.success) {
    throw new Error(`${LOCK_FILE} is invalid: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
  }
  return parsed.data;
}

export function serializeLock(lock: Lock): string {
  const files = Object.fromEntries(Object.entries(lock.files).sort(([a], [b]) => a.localeCompare(b)));
  return `${JSON.stringify({ version: lock.version, modules: lock.modules, files }, null, 2)}\n`;
}

export function writeLock(cwd: string, lock: Lock): void {
  const file = path.join(cwd, LOCK_FILE);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, serializeLock(lock));
}
