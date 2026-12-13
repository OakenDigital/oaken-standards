#!/usr/bin/env node
// Linear API fallback for agents that do not have Linear MCP tools.
// Managed by Oaken Standards (scripts/oaken/**); change it in OakenDigital/oaken-standards.
// Usage: node scripts/oaken/linear.mjs help

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const HELP = `Linear API fallback (needs LINEAR_API_KEY). Prefer Linear MCP tools when the session has them.

  issue <ID>                                  Show an issue (title, state, labels, branch, description)
  list [--state S] [--label L] [--limit N]    List project issues, newest activity first
       [--project P | --all-projects]
  create --title T [--description D | --description-file F]
         [--state S] [--label L]... [--parent ID] [--priority 0-4]
  move <ID> "<state>"                         Change an issue's state
  comment <ID> "<markdown>" | --file F        Add a comment (--file - reads stdin)
  link <ID> <url> ["title"]                   Attach a URL (e.g. a PR) to an issue
  label <ID> add|remove <name>                Add or remove one label
  states                                      List the team's workflow states
  labels                                      List team and workspace labels
  query '<graphql>' ['<variables json>']      Run any GraphQL query

Team and project come from oaken.config.json. Output is JSON on stdout.`;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function readConfig() {
  const file = path.join(ROOT, "oaken.config.json");
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}

const config = readConfig();
const TEAM_KEY = config.linear?.teamKey;

function requireTeamKey() {
  if (!TEAM_KEY) fail("oaken.config.json has no linear.teamKey.");
}
const PROJECT = config.linear?.project;

async function gql(query, variables = {}) {
  const key = process.env.LINEAR_API_KEY;
  if (!key) {
    fail(
      "LINEAR_API_KEY is not set. Use the Linear MCP tools if this session has them; " +
        "otherwise add LINEAR_API_KEY (see docs/oaken/linear-access.md).",
    );
  }
  const res = await fetch("https://api.linear.app/graphql", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: key },
    body: JSON.stringify({ query, variables }),
  });
  let body;
  try {
    body = await res.json();
  } catch {
    fail(`Linear API returned HTTP ${res.status}`);
  }
  if (!res.ok || body.errors?.length) {
    fail(`Linear API error: ${body.errors?.map((e) => e.message).join("; ") || `HTTP ${res.status}`}`);
  }
  return body.data;
}

const print = (value) => console.log(JSON.stringify(value, null, 2));
const flatLabels = (issue) => ({ ...issue, labels: issue.labels?.nodes.map((l) => l.name) ?? [] });

let teamCache;
async function team() {
  if (teamCache) return teamCache;
  requireTeamKey();
  const data = await gql(
    `query Team($key: String!) {
      teams(filter: { key: { eq: $key } }) {
        nodes { id name states(first: 100) { nodes { id name type position } } labels(first: 250) { nodes { id name } } }
      }
      issueLabels(first: 250) { nodes { id name team { id } } }
    }`,
    { key: TEAM_KEY },
  );
  const found = data.teams.nodes[0];
  if (!found) fail(`No Linear team with key ${TEAM_KEY} is visible to this API key.`);
  teamCache = {
    id: found.id,
    name: found.name,
    states: found.states.nodes,
    labels: [...found.labels.nodes, ...data.issueLabels.nodes.filter((l) => !l.team)],
  };
  return teamCache;
}

async function stateId(name) {
  const { states } = await team();
  const state = states.find((s) => s.name.toLowerCase() === name.toLowerCase());
  if (!state) fail(`No state "${name}". Available: ${states.map((s) => s.name).join(", ")}`);
  return state.id;
}

async function labelId(name) {
  const { labels } = await team();
  const label = labels.find((l) => l.name.toLowerCase() === name.toLowerCase());
  if (!label) fail(`No label "${name}". Run \`node scripts/oaken/linear.mjs labels\` to list them.`);
  return label.id;
}

async function issueRef(identifier) {
  if (!identifier) fail(`Missing issue ID, e.g. ${TEAM_KEY ?? "ENG"}-123`);
  const data = await gql(
    `query Ref($id: String!) { issue(id: $id) { id identifier labels { nodes { id name } } } }`,
    { id: identifier },
  );
  if (!data.issue) fail(`Issue ${identifier} not found`);
  return data.issue;
}

function readBody(text, file) {
  if (file === "-") return readFileSync(0, "utf8");
  if (file) return readFileSync(path.resolve(file), "utf8");
  return text;
}

const commands = {
  async issue([id]) {
    const data = await gql(
      `query Issue($id: String!) {
        issue(id: $id) {
          identifier title url branchName priority description
          state { name type } labels { nodes { name } } project { name } assignee { name }
          parent { identifier title }
          children { nodes { identifier title state { name } } }
          attachments { nodes { title url } }
        }
      }`,
      { id },
    );
    if (!data.issue) fail(`Issue ${id} not found`);
    print(flatLabels(data.issue));
  },

  async list(_args, opts) {
    requireTeamKey();
    const filter = { team: { key: { eq: TEAM_KEY } } };
    const project = opts["all-projects"] ? undefined : (opts.project ?? PROJECT);
    if (project) filter.project = { name: { eq: project } };
    if (opts.state) filter.state = { name: { eqIgnoreCase: opts.state } };
    if (opts.label?.length) filter.labels = { some: { name: { eqIgnoreCase: opts.label[0] } } };
    const data = await gql(
      `query List($filter: IssueFilter, $first: Int) {
        issues(filter: $filter, first: $first, orderBy: updatedAt) {
          nodes { identifier title priority url branchName createdAt updatedAt state { name } labels { nodes { name } } }
        }
      }`,
      { filter, first: Number(opts.limit ?? 50) },
    );
    print(data.issues.nodes.map((i) => ({ ...flatLabels(i), state: i.state.name })));
  },

  async create(_args, opts) {
    if (!opts.title) fail("create needs --title");
    const { id: teamId } = await team();
    const input = { teamId, title: opts.title };
    const description = readBody(opts.description, opts["description-file"]);
    if (description) input.description = description;
    if (opts.state) input.stateId = await stateId(opts.state);
    if (opts.label?.length) input.labelIds = await Promise.all(opts.label.map(labelId));
    if (opts.parent) input.parentId = (await issueRef(opts.parent)).id;
    if (opts.priority !== undefined) input.priority = Number(opts.priority);
    if (PROJECT && !opts["all-projects"]) {
      const data = await gql(`query Project($name: String!) { projects(filter: { name: { eq: $name } }) { nodes { id } } }`, {
        name: opts.project ?? PROJECT,
      });
      if (data.projects.nodes[0]) input.projectId = data.projects.nodes[0].id;
    }
    const data = await gql(
      `mutation Create($input: IssueCreateInput!) { issueCreate(input: $input) { success issue { identifier url branchName } } }`,
      { input },
    );
    print(data.issueCreate.issue);
  },

  async move([id, state]) {
    if (!state) fail('Usage: move <ID> "<state>"');
    const issue = await issueRef(id);
    const data = await gql(
      `mutation Move($id: String!, $stateId: String!) {
        issueUpdate(id: $id, input: { stateId: $stateId }) { success issue { identifier state { name } } }
      }`,
      { id: issue.id, stateId: await stateId(state) },
    );
    print(data.issueUpdate.issue);
  },

  async comment([id, text], opts) {
    const body = readBody(text, opts.file);
    if (!body) fail('Usage: comment <ID> "<markdown>" | --file <path>');
    const issue = await issueRef(id);
    const data = await gql(
      `mutation Comment($input: CommentCreateInput!) { commentCreate(input: $input) { success comment { url } } }`,
      { input: { issueId: issue.id, body } },
    );
    print(data.commentCreate.comment);
  },

  async link([id, url, title]) {
    if (!url) fail("Usage: link <ID> <url> [title]");
    const issue = await issueRef(id);
    const data = await gql(
      `mutation Link($issueId: String!, $url: String!, $title: String) {
        attachmentLinkURL(issueId: $issueId, url: $url, title: $title) { success }
      }`,
      { issueId: issue.id, url, title: title ?? url },
    );
    print({ identifier: issue.identifier, linked: data.attachmentLinkURL.success, url });
  },

  async label([id, op, name]) {
    if (!["add", "remove"].includes(op) || !name) fail("Usage: label <ID> add|remove <name>");
    const issue = await issueRef(id);
    const target = await labelId(name);
    const current = issue.labels.nodes.map((l) => l.id);
    const labelIds = op === "add" ? [...new Set([...current, target])] : current.filter((l) => l !== target);
    const data = await gql(
      `mutation Labels($id: String!, $labelIds: [String!]) {
        issueUpdate(id: $id, input: { labelIds: $labelIds }) { success issue { identifier labels { nodes { name } } } }
      }`,
      { id: issue.id, labelIds },
    );
    print(flatLabels(data.issueUpdate.issue));
  },

  async states() {
    const { states } = await team();
    print([...states].sort((a, b) => a.position - b.position).map(({ name, type }) => ({ name, type })));
  },

  async labels() {
    const { labels } = await team();
    print(labels.map((l) => l.name).sort());
  },

  async query([query, vars]) {
    if (!query) fail("Usage: query '<graphql>' ['<variables json>']");
    print(await gql(query, vars ? JSON.parse(vars) : {}));
  },
};

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    state: { type: "string" },
    label: { type: "string", multiple: true },
    limit: { type: "string" },
    project: { type: "string" },
    "all-projects": { type: "boolean" },
    title: { type: "string" },
    description: { type: "string" },
    "description-file": { type: "string" },
    parent: { type: "string" },
    priority: { type: "string" },
    file: { type: "string" },
    help: { type: "boolean", short: "h" },
  },
});

const [command, ...args] = positionals;
if (!command || values.help || command === "help") {
  console.log(HELP);
} else if (!commands[command]) {
  fail(`Unknown command "${command}".\n\n${HELP}`);
} else {
  await commands[command](args, values);
}
