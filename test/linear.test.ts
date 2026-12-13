import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runInit } from "../src/commands/init.js";
import { runLinearSetup } from "../src/commands/linear-setup.js";
import { collectLinear, positionFor, type Fetch, type TeamState } from "../src/linear.js";
import { loadManifests } from "../src/manifest.js";

const manifests = loadManifests();
const catalog = collectLinear(manifests, ["core", "release-uat", "design-lane", "e2e-lane"]);
const status = (name: string) => catalog.statuses.find((s) => s.name === name)!;

const stockStates: TeamState[] = [
  { id: "s1", name: "Backlog", type: "backlog", position: 0 },
  { id: "s2", name: "Todo", type: "unstarted", position: 1 },
  { id: "s3", name: "In Progress", type: "started", position: 2 },
  { id: "s4", name: "In Review", type: "started", position: 3 },
  { id: "s5", name: "Done", type: "completed", position: 4 },
  { id: "s6", name: "Canceled", type: "canceled", position: 5 },
  { id: "s7", name: "Duplicate", type: "canceled", position: 6 },
];

describe("collectLinear", () => {
  it("orders statuses across modules by workflow order", () => {
    expect(catalog.statuses.map((s) => s.name)).toEqual([
      "Backlog",
      "Todo",
      "Design Needed",
      "Design Review",
      "Design Approved",
      "Dev Ready",
      "In Progress",
      "Dev Complete",
      "In Review",
      "Done",
      "Canceled",
      "Duplicate",
    ]);
    expect(catalog.labels.map((l) => l.name)).toContain("needs-e2e");
  });
});

describe("positionFor", () => {
  it("places a status between same-type neighbours", () => {
    expect(positionFor(status("Dev Complete"), catalog.statuses, stockStates)).toBe(2.5);
  });

  it("places a status after the last same-type predecessor", () => {
    expect(positionFor(status("Design Needed"), catalog.statuses, stockStates)).toBe(2);
  });

  it("uses the next same-type status when there is no predecessor", () => {
    const states = stockStates.filter((s) => s.name !== "Todo");
    expect(positionFor(status("Todo"), catalog.statuses, states)).toBeUndefined();
    expect(positionFor(status("In Progress"), catalog.statuses, stockStates.filter((s) => s.name !== "In Progress"))).toBe(2);
  });

  it("matches names case-insensitively", () => {
    const states = stockStates.map((s) => ({ ...s, name: s.name.toUpperCase() }));
    expect(positionFor(status("Dev Complete"), catalog.statuses, states)).toBe(2.5);
  });
});

describe("linear-setup with LINEAR_API_KEY", () => {
  let cwd: string;
  const calls: { query: string; variables: Record<string, unknown> }[] = [];

  const fakeFetch = (failLabels: string[] = []): Fetch =>
    (async (_url: string, init: { body: string }) => {
      const { query, variables } = JSON.parse(init.body);
      calls.push({ query, variables });
      const json = (data: unknown) => ({ ok: true, status: 200, json: async () => data });
      if (query.includes("OakenTeam")) {
        return json({
          data: {
            teams: { nodes: [{ id: "team-1", name: "Example Team", states: { nodes: stockStates }, labels: { nodes: [{ name: "e2e" }] } }] },
            issueLabels: { nodes: [{ name: "Needs-Design", team: null }, { name: "other-team", team: { id: "x" } }] },
          },
        });
      }
      if (query.includes("issueLabelCreate") && failLabels.includes(variables.input.name)) {
        return json({ errors: [{ message: "Forbidden" }] });
      }
      return json({ data: { ok: { success: true } } });
    }) as unknown as Fetch;

  beforeEach(async () => {
    cwd = mkdtempSync(path.join(tmpdir(), "oaken-linear-"));
    calls.length = 0;
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("LINEAR_API_KEY", "lin_api_test");
    await runInit({ cwd, config: fileURLToPath(new URL("./fixtures/full.json", import.meta.url)) });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    rmSync(cwd, { recursive: true, force: true });
  });

  it("creates only missing statuses and labels", async () => {
    expect(await runLinearSetup({ cwd, fetchImpl: fakeFetch() })).toBe(0);
    const created = (kind: string) =>
      calls.filter((c) => c.query.includes(kind)).map((c) => (c.variables.input as { name: string }).name);
    expect(created("workflowStateCreate")).toEqual(["Design Needed", "Design Review", "Design Approved", "Dev Ready", "Dev Complete"]);
    expect(created("issueLabelCreate")).toEqual(["design-exempt", "needs-e2e", "e2e-exempt", "e2e-complete"]);
    const input = (name: string) => calls.find((c) => (c.variables.input as { name?: string })?.name === name)?.variables.input;
    expect(input("Dev Complete")).toMatchObject({ teamId: "team-1", type: "started", position: 2.5 });
    const unstarted = ["Design Needed", "Design Approved", "Dev Ready"].map((n) => (input(n) as { position: number }).position);
    expect(unstarted).toEqual([2, 3, 4]);
    expect(calls[0]?.variables).toEqual({ key: "EXM" });
  });

  it("writes nothing on --dry-run", async () => {
    expect(await runLinearSetup({ cwd, dryRun: true, fetchImpl: fakeFetch() })).toBe(0);
    expect(calls.filter((c) => c.query.startsWith("mutation"))).toEqual([]);
  });

  it("lists failures for manual creation and exits non-zero", async () => {
    expect(await runLinearSetup({ cwd, fetchImpl: fakeFetch(["needs-e2e"]) })).toBe(1);
    const output = vi.mocked(console.log).mock.calls.flat().join("\n");
    expect(output).toContain("label needs-e2e");
  });
});
