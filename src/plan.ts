import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { BlockError, hasBlocks, mergeBlocks, parseBlocks, removeBlocks } from "./blocks.js";
import { blockHash, sha256, type Lock, type LockEntry } from "./lock.js";
import { CONFLICT_SUFFIX } from "./paths.js";
import type { RenderedFile } from "./render.js";

export type Action =
  | { kind: "create"; target: string; file: RenderedFile; next: string }
  | { kind: "update"; target: string; file?: RenderedFile; next: string; detail?: string }
  | { kind: "unchanged"; target: string; file: RenderedFile }
  | { kind: "skip-scaffold"; target: string; file: RenderedFile }
  | { kind: "edited"; target: string; file: RenderedFile; next: string; detail: string }
  | { kind: "unmanaged"; target: string; file: RenderedFile; next: string; detail: string }
  | { kind: "delete"; target: string }
  | { kind: "orphan-edited"; target: string }
  | { kind: "invalid"; target: string; detail: string };

export interface PlanOptions {
  cwd: string;
  rendered: RenderedFile[];
  lock: Lock | undefined;
  /** Overwrite local edits to managed files and blocks, and replace unmanaged managed-class files. */
  force?: boolean;
}

function readText(file: string): string | undefined {
  if (!existsSync(file)) return undefined;
  return readFileSync(file, "utf8").replace(/\r\n/g, "\n");
}

function planManaged(file: RenderedFile, current: string | undefined, entry: LockEntry | undefined, force: boolean): Action {
  const { target, content } = file;
  if (current === undefined) return { kind: "create", target, file, next: content };
  if (current === content) return { kind: "unchanged", target, file };
  if (entry?.class === "managed") {
    if (sha256(current) !== entry.sha256 && !force) {
      return { kind: "edited", target, file, next: content, detail: "file was edited by hand" };
    }
    return { kind: "update", target, file, next: content };
  }
  if (force) return { kind: "update", target, file, next: content, detail: "replaced unmanaged file (--force)" };
  return {
    kind: "unmanaged",
    target,
    file,
    next: content,
    detail: "file exists and is not managed by Oaken Standards",
  };
}

function planBlock(file: RenderedFile, current: string | undefined, entry: LockEntry | undefined, force: boolean): Action {
  const { target, content } = file;
  if (current === undefined) return { kind: "create", target, file, next: content };

  let currentBlocks;
  try {
    currentBlocks = parseBlocks(current);
  } catch (error) {
    if (error instanceof BlockError) return { kind: "invalid", target, detail: error.message };
    throw error;
  }

  if (!hasBlocks(current) && entry?.class !== "block") {
    return {
      kind: "unmanaged",
      target,
      file,
      next: content,
      detail: "file exists without Oaken blocks; merge the blocks from the .oaken-new copy",
    };
  }

  const lockedBlocks = entry?.class === "block" ? entry.blocks : {};
  const edited = currentBlocks
    .filter((b) => lockedBlocks[b.id] !== undefined && blockHash(b.content) !== lockedBlocks[b.id])
    .map((b) => b.id);
  const renderedIds = new Set((file.blocks ?? []).map((b) => b.id));
  const removeIds = Object.keys(lockedBlocks).filter((id) => !renderedIds.has(id));
  const next = mergeBlocks(current, content, removeIds);

  if (edited.length && !force) {
    return {
      kind: "edited",
      target,
      file,
      next,
      detail: `block${edited.length > 1 ? "s" : ""} edited by hand: ${edited.join(", ")}`,
    };
  }
  if (next === current) return { kind: "unchanged", target, file };
  return { kind: "update", target, file, next };
}

export function planProject({ cwd, rendered, lock, force = false }: PlanOptions): Action[] {
  const actions: Action[] = [];
  const renderedTargets = new Set(rendered.map((f) => f.target));

  for (const file of rendered) {
    const abs = path.join(cwd, file.target);
    const current = readText(abs);
    const entry = lock?.files[file.target];

    if (file.class === "scaffold") {
      if (current !== undefined || entry) actions.push({ kind: "skip-scaffold", target: file.target, file });
      else actions.push({ kind: "create", target: file.target, file, next: file.content });
    } else if (file.class === "managed") {
      actions.push(planManaged(file, current, entry, force));
    } else {
      actions.push(planBlock(file, current, entry, force));
    }
  }

  for (const [target, entry] of Object.entries(lock?.files ?? {})) {
    if (renderedTargets.has(target) || entry.class === "scaffold") continue;
    const current = readText(path.join(cwd, target));
    if (current === undefined) continue;

    if (entry.class === "managed") {
      if (sha256(current) === entry.sha256 || force) actions.push({ kind: "delete", target });
      else actions.push({ kind: "orphan-edited", target });
    } else {
      try {
        const next = removeBlocks(current, Object.keys(entry.blocks));
        if (next !== current) actions.push({ kind: "update", target, next, detail: "removed blocks of a disabled module" });
      } catch (error) {
        if (error instanceof BlockError) actions.push({ kind: "invalid", target, detail: error.message });
        else throw error;
      }
    }
  }
  return actions;
}

export const DRIFT_KINDS = new Set<Action["kind"]>([
  "create",
  "update",
  "edited",
  "unmanaged",
  "delete",
  "orphan-edited",
  "invalid",
]);

export const BLOCKING_KINDS = new Set<Action["kind"]>(["edited", "invalid"]);

export interface ApplyResult {
  lock: Lock;
  written: string[];
  conflictCopies: string[];
}

/** The lock that applying `actions` would produce. */
export function lockFor(actions: Action[], base: { version: string; modules: string[] }): Lock {
  const files: Record<string, LockEntry> = {};
  for (const action of actions) {
    if (!("file" in action) || !action.file || action.kind === "unmanaged") continue;
    const { file } = action;
    if (file.class === "managed") {
      files[file.target] = { class: "managed", module: file.module, sha256: sha256(file.content) };
    } else if (file.class === "block") {
      const blocks = Object.fromEntries((file.blocks ?? []).map((b) => [b.id, blockHash(b.content)]));
      files[file.target] = { class: "block", module: file.module, blocks };
    } else {
      files[file.target] = { class: "scaffold", module: file.module };
    }
  }
  return { version: base.version, modules: base.modules, files };
}

/** Writes the plan to disk and returns the new lock. Callers must check BLOCKING_KINDS first. */
export function applyPlan(cwd: string, actions: Action[], base: { version: string; modules: string[] }): ApplyResult {
  const written: string[] = [];
  const conflictCopies: string[] = [];

  const write = (target: string, text: string, mode?: number) => {
    const abs = path.join(cwd, target);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, text);
    if (mode !== undefined) chmodSync(abs, mode);
  };

  for (const action of actions) {
    switch (action.kind) {
      case "create":
      case "update":
        write(action.target, action.next, action.file?.mode);
        written.push(action.target);
        break;
      case "unmanaged": {
        const copy = `${action.target}${CONFLICT_SUFFIX}`;
        write(copy, action.next, action.file.mode);
        conflictCopies.push(copy);
        break;
      }
      case "delete":
        rmSync(path.join(cwd, action.target));
        written.push(action.target);
        break;
      case "edited":
      case "invalid":
        throw new Error(`Refusing to apply a plan with ${action.kind} file ${action.target}`);
      default:
        break;
    }
  }

  return { lock: lockFor(actions, base), written, conflictCopies };
}
