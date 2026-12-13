import { existsSync } from "node:fs";
import path from "node:path";
import { log, printActions } from "../output.js";
import { CONFLICT_SUFFIX, PACKAGE_NAME } from "../paths.js";
import { serializeLock } from "../lock.js";
import { DRIFT_KINDS, lockFor } from "../plan.js";
import { lockBase, loadProject, planFor } from "../project.js";
import { VERSION } from "../version.js";

export interface CheckOptions {
  cwd: string;
}

export function runCheck({ cwd }: CheckOptions): number {
  const project = loadProject(cwd);
  if (!project.lock) {
    log.fail("No .oaken/lock.json. Run `oaken init` (or `oaken sync`) and commit the result.");
    return 1;
  }
  if (project.lock.version !== VERSION) {
    log.fail(
      `This project is pinned to ${project.lock.version} but this is ${VERSION}. ` +
        `Run \`pnpm dlx ${PACKAGE_NAME}@${project.lock.version} check\`.`,
    );
    return 1;
  }

  const { rendered, actions } = planFor(project);
  const drift = actions.filter((a) => DRIFT_KINDS.has(a.kind));
  const leftovers = rendered
    .map((f) => `${f.target}${CONFLICT_SUFFIX}`)
    .filter((copy) => existsSync(path.join(cwd, copy)));
  const lockStale = serializeLock(project.lock) !== serializeLock(lockFor(actions, lockBase(project)));

  if (!drift.length && !leftovers.length && !lockStale) {
    log.ok(`Oaken Standards ${VERSION}: ${rendered.length} files match.`);
    return 0;
  }

  if (drift.length) {
    log.fail("Files differ from what Oaken Standards would generate:");
    printActions(drift);
  }
  if (leftovers.length) {
    log.fail("Unmerged .oaken-new copies are still in the repo:");
    for (const copy of leftovers) log.info(`    ${copy}`);
  }
  if (lockStale) log.fail(".oaken/lock.json does not match oaken.config.json and the generated files.");
  log.info("");
  log.info("  Run `oaken sync` locally, keep project-specific text outside the Oaken blocks, and commit.");
  return 1;
}
