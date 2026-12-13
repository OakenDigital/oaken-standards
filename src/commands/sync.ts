import { changesBetween } from "../changelog.js";
import { serializeLock, writeLock } from "../lock.js";
import { log, printActions } from "../output.js";
import { PACKAGE_NAME } from "../paths.js";
import { applyPlan, BLOCKING_KINDS, lockFor } from "../plan.js";
import { loadProject, lockBase, planFor, type Project } from "../project.js";
import { compareVersions, VERSION } from "../version.js";

export interface SyncOptions {
  cwd: string;
  dryRun?: boolean;
  force?: boolean;
}

/** Renders and writes the project. Shared by `sync` and `add`. */
export function syncProject(project: Project, options: SyncOptions): number {
  const { lock } = project;
  if (lock && compareVersions(lock.version, VERSION) > 0 && !options.force) {
    log.fail(
      `This project uses Oaken Standards ${lock.version}, but you are running ${VERSION}. ` +
        `Run \`pnpm dlx ${PACKAGE_NAME}@${lock.version} sync\`, or a newer version.`,
    );
    return 1;
  }

  const { actions } = planFor(project, options.force);
  const blocking = actions.filter((a) => BLOCKING_KINDS.has(a.kind));
  if (blocking.length) {
    log.fail("Sync stopped. These Oaken-managed files were changed by hand:");
    printActions(blocking);
    log.info("");
    log.info("  Move project-specific text outside the <!-- BEGIN/END:oaken --> blocks (or out of the managed file),");
    log.info("  restore the managed text, then sync again. To discard the hand edits instead, run with --force.");
    return 1;
  }

  const changes = actions.filter((a) => a.kind !== "unchanged" && a.kind !== "skip-scaffold");
  const lockCurrent = lock !== undefined && serializeLock(lock) === serializeLock(lockFor(actions, lockBase(project)));
  if (!changes.length && lockCurrent) {
    log.ok(`Already up to date with Oaken Standards ${VERSION}.`);
    return 0;
  }

  log.heading(options.dryRun ? "Would change:" : "Changes:");
  printActions(actions);
  if (options.dryRun) return 0;

  const result = applyPlan(project.cwd, actions, lockBase(project));
  writeLock(project.cwd, result.lock);

  for (const a of actions.filter((a) => a.kind === "orphan-edited")) {
    log.warn(`${a.target} belongs to a module you removed but was edited by hand; it is no longer managed.`);
  }
  if (result.conflictCopies.length) {
    log.warn("Existing files need a manual merge. Compare each with its .oaken-new copy:");
    for (const copy of result.conflictCopies) log.info(`    ${copy}`);
  }

  const from = lock?.version ?? "0.0.0";
  log.ok(`Synced to Oaken Standards ${VERSION} (${result.written.length} files changed).`);
  const notes = compareVersions(VERSION, from) > 0 ? changesBetween(from, VERSION) : "";
  if (notes) {
    log.heading(`What changed since ${from} (paste into the PR body):`);
    log.info(notes);
  }
  return 0;
}

export function runSync(options: SyncOptions): number {
  const project = loadProject(options.cwd);
  if (!project.lock) {
    log.warn("No .oaken/lock.json found. Treating every existing file as unmanaged (same as init).");
  }
  return syncProject(project, options);
}
