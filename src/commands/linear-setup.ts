import {
  collectLinear,
  createLabel,
  createStatus,
  fetchTeam,
  positionFor,
  type Fetch,
  type LinearCatalog,
} from "../linear.js";
import { orderModules } from "../manifest.js";
import { log, paint } from "../output.js";
import { loadProject, type Project } from "../project.js";
import { renderPartial } from "../render.js";
import { VERSION } from "../version.js";

export interface LinearSetupOptions {
  cwd: string;
  dryRun?: boolean;
  /** Print only the agent prompt (plain text), for pasting into an agent with Linear MCP. */
  prompt?: boolean;
  fetchImpl?: Fetch;
}

export function catalogFor(project: Pick<Project, "manifests" | "resolved">): LinearCatalog {
  return collectLinear(project.manifests, orderModules(project.resolved.modules, project.manifests));
}

export function agentPrompt(project: Pick<Project, "manifests" | "resolved">): string {
  return renderPartial("linear-setup-prompt", project.resolved, project.manifests, VERSION);
}

function printChecklist(project: Project, catalog: LinearCatalog): void {
  const { team, teamKey, project: linearProject } = project.resolved.linear;
  log.heading(`Linear checklist — team ${team} (${teamKey}), project ${linearProject}`);
  log.info("");
  log.info(paint("bold", "Workflow statuses") + paint("dim", ` (team-wide; ${team} → Settings → Workflow)`));
  for (const s of catalog.statuses) log.info(`  • ${s.name.padEnd(16)} ${paint("dim", s.type.padEnd(10))} ${s.description}`);
  log.info("");
  log.info(paint("bold", "Labels"));
  for (const l of catalog.labels) log.info(`  • ${l.name.padEnd(16)} ${paint("dim", l.module.padEnd(12))} ${l.description}`);
}

async function applyWithApi(project: Project, catalog: LinearCatalog, apiKey: string, options: LinearSetupOptions): Promise<number> {
  const { teamKey } = project.resolved.linear;
  const team = await fetchTeam(apiKey, teamKey, options.fetchImpl);
  if (!team) {
    log.fail(`No Linear team with key ${teamKey} is visible to this API key.`);
    return 1;
  }

  log.heading(`Linear API — team ${team.name}${options.dryRun ? " (dry run)" : ""}`);
  const states = [...team.states];
  const stateNames = new Set(team.states.map((s) => s.name.toLowerCase()));
  const labelNames = new Set(team.labels.map((l) => l.toLowerCase()));
  const manual: string[] = [];

  for (const status of catalog.statuses) {
    if (stateNames.has(status.name.toLowerCase())) {
      log.ok(`Status ${status.name}`);
      continue;
    }
    if (options.dryRun) {
      log.warn(`Status ${status.name} is missing (would create)`);
      continue;
    }
    try {
      const position = positionFor(status, catalog.statuses, states);
      await createStatus(apiKey, team.id, status, position, options.fetchImpl);
      if (position !== undefined) states.push({ id: "", name: status.name, type: status.type, position });
      log.ok(`Created status ${status.name}`);
    } catch (error) {
      log.warn(`Could not create status ${status.name}: ${(error as Error).message}`);
      manual.push(`${status.name} (${status.type})`);
    }
  }

  for (const label of catalog.labels) {
    if (labelNames.has(label.name.toLowerCase())) {
      log.ok(`Label ${label.name}`);
      continue;
    }
    if (options.dryRun) {
      log.warn(`Label ${label.name} is missing (would create)`);
      continue;
    }
    try {
      await createLabel(apiKey, team.id, label, options.fetchImpl);
      log.ok(`Created label ${label.name}`);
    } catch (error) {
      log.warn(`Could not create label ${label.name}: ${(error as Error).message}`);
      manual.push(`label ${label.name}`);
    }
  }

  if (manual.length) {
    log.info("");
    log.warn(`Create these by hand in ${team.name} → Settings (an admin may be required):`);
    for (const item of manual) log.info(`    ${item}`);
    return 1;
  }
  return 0;
}

export async function runLinearSetup(options: LinearSetupOptions): Promise<number> {
  const project = loadProject(options.cwd);
  const catalog = catalogFor(project);

  if (options.prompt) {
    process.stdout.write(agentPrompt(project));
    return 0;
  }

  printChecklist(project, catalog);

  const apiKey = process.env.LINEAR_API_KEY;
  if (apiKey) return applyWithApi(project, catalog, apiKey, options);

  log.heading("How to apply it");
  log.info(`  ${paint("bold", "1. Preferred — an agent with Linear MCP or the Linear plugin.")} Paste this prompt into Cursor, Claude Code, or Codex:`);
  log.info("");
  log.info(paint("dim", agentPrompt(project).replace(/^/gm, "     ")));
  log.info(`  ${paint("bold", "2. Fallback — Linear API key.")} Create a personal key (Linear → Settings → Security & access → Personal API keys), then:`);
  log.info("       LINEAR_API_KEY=lin_api_... pnpm dlx @oakendigital/standards linear-setup");
  log.info("     The API path also creates missing statuses, which Linear MCP cannot do.");
  log.info(`  ${paint("bold", "3. By hand")} — use the checklist above in Linear settings.`);
  log.dim("\n  `oaken linear-setup --prompt | pbcopy` copies just the agent prompt.");
  return 0;
}
