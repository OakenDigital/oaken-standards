import type { Manifest } from "./manifest.js";

export interface LinearStatus {
  name: string;
  type: string;
  order: number;
  description: string;
  module: string;
}

export interface LinearLabel {
  name: string;
  color: string;
  description: string;
  module: string;
}

export interface LinearCatalog {
  statuses: LinearStatus[];
  labels: LinearLabel[];
}

/** Statuses and labels required by the enabled modules, statuses in workflow order. */
export function collectLinear(manifests: Map<string, Manifest>, modules: string[]): LinearCatalog {
  const statuses: LinearStatus[] = [];
  const labels: LinearLabel[] = [];
  for (const id of modules) {
    const linear = manifests.get(id)?.linear;
    for (const s of linear?.statuses ?? []) statuses.push({ ...s, module: id });
    for (const l of linear?.labels ?? []) labels.push({ ...l, module: id });
  }
  statuses.sort((a, b) => a.order - b.order);
  return { statuses, labels };
}

const API = "https://api.linear.app/graphql";

export type Fetch = typeof fetch;

export async function gql<T>(
  apiKey: string,
  query: string,
  variables: Record<string, unknown>,
  fetchImpl: Fetch = fetch,
): Promise<T> {
  const res = await fetchImpl(API, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: apiKey },
    body: JSON.stringify({ query, variables }),
  });
  const body = (await res.json()) as { data?: T; errors?: { message: string }[] };
  if (!res.ok || body.errors?.length) {
    throw new Error(body.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`);
  }
  return body.data as T;
}

export interface TeamState {
  id: string;
  name: string;
  type: string;
  position: number;
}

export interface TeamSnapshot {
  id: string;
  name: string;
  states: TeamState[];
  labels: string[];
}

const TEAM_QUERY = `query OakenTeam($key: String!) {
  teams(filter: { key: { eq: $key } }) {
    nodes {
      id
      name
      states(first: 100) { nodes { id name type position } }
      labels(first: 250) { nodes { name } }
    }
  }
  issueLabels(first: 250) { nodes { name team { id } } }
}`;

interface TeamQueryData {
  teams: {
    nodes: {
      id: string;
      name: string;
      states: { nodes: TeamState[] };
      labels: { nodes: { name: string }[] };
    }[];
  };
  issueLabels: { nodes: { name: string; team: { id: string } | null }[] };
}

export async function fetchTeam(apiKey: string, teamKey: string, fetchImpl?: Fetch): Promise<TeamSnapshot | undefined> {
  const data = await gql<TeamQueryData>(apiKey, TEAM_QUERY, { key: teamKey }, fetchImpl);
  const team = data.teams.nodes[0];
  if (!team) return undefined;
  const workspaceLabels = data.issueLabels.nodes.filter((l) => !l.team).map((l) => l.name);
  return {
    id: team.id,
    name: team.name,
    states: team.states.nodes,
    labels: [...team.labels.nodes.map((l) => l.name), ...workspaceLabels],
  };
}

/**
 * Picks a position for a missing status so it lands between its neighbours in `catalog` order.
 * Linear orders statuses by `position` within each type column.
 */
export function positionFor(status: LinearStatus, catalog: LinearStatus[], existing: TeamState[]): number | undefined {
  const byName = new Map(existing.map((s) => [s.name.toLowerCase(), s]));
  const index = catalog.findIndex((s) => s.name === status.name);
  const sameType = (s: TeamState | undefined) => (s && s.type === status.type ? s : undefined);
  let before: TeamState | undefined;
  for (let i = index - 1; i >= 0 && !before; i--) before = sameType(byName.get(catalog[i]!.name.toLowerCase()));
  let after: TeamState | undefined;
  for (let i = index + 1; i < catalog.length && !after; i++) after = sameType(byName.get(catalog[i]!.name.toLowerCase()));
  if (before && after) return (before.position + after.position) / 2;
  if (before) return before.position + 1;
  if (after) return after.position - 1;
  return undefined;
}

const STATE_COLORS: Record<string, string> = {
  backlog: "#bec2c8",
  unstarted: "#e2e2e2",
  started: "#f2c94c",
  completed: "#5e6ad2",
  canceled: "#95a2b3",
};

export async function createStatus(
  apiKey: string,
  teamId: string,
  status: LinearStatus,
  position: number | undefined,
  fetchImpl?: Fetch,
): Promise<void> {
  await gql(
    apiKey,
    `mutation OakenState($input: WorkflowStateCreateInput!) { workflowStateCreate(input: $input) { success } }`,
    {
      input: {
        teamId,
        name: status.name,
        type: status.type,
        color: STATE_COLORS[status.type] ?? "#e2e2e2",
        description: status.description,
        ...(position !== undefined ? { position } : {}),
      },
    },
    fetchImpl,
  );
}

export async function createLabel(apiKey: string, teamId: string, label: LinearLabel, fetchImpl?: Fetch): Promise<void> {
  await gql(
    apiKey,
    `mutation OakenLabel($input: IssueLabelCreateInput!) { issueLabelCreate(input: $input) { success } }`,
    { input: { teamId, name: label.name, color: label.color, description: label.description } },
    fetchImpl,
  );
}
