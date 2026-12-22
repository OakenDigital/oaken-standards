import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { MODULES_DIR } from "./paths.js";

const WhenSchema = z
  .object({
    module: z.string().optional(),
    anyModule: z.array(z.string()).optional(),
    notModule: z.string().optional(),
    config: z.string().optional(),
  })
  .strict();

const FileEntrySchema = z
  .object({
    template: z.string().min(1),
    target: z.string().min(1),
    class: z.enum(["managed", "block", "scaffold"]),
    mode: z.enum(["644", "755"]).optional(),
    engine: z.enum(["handlebars", "none"]).optional(),
    when: WhenSchema.optional(),
  })
  .strict();

const ManifestSchema = z
  .object({
    id: z.string().regex(/^[a-z][a-z0-9-]*$/),
    title: z.string().min(1),
    description: z.string().min(1),
    group: z.enum(["release", "stack"]).optional(),
    default: z.boolean().optional(),
    requires: z.array(z.string()).optional(),
    conflicts: z.array(z.string()).optional(),
    requiresConfig: z.array(z.string()).optional(),
    files: z.array(FileEntrySchema),
    linear: z
      .object({
        statuses: z
          .array(
            z
              .object({
                name: z.string(),
                type: z.enum(["backlog", "unstarted", "started", "completed", "canceled"]),
                order: z.number(),
                description: z.string(),
              })
              .strict(),
          )
          .optional(),
        labels: z
          .array(
            z
              .object({
                name: z.string(),
                color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
                description: z.string(),
              })
              .strict(),
          )
          .optional(),
      })
      .strict()
      .optional(),
    env: z
      .array(
        z
          .object({
            name: z.string().regex(/^[A-Z][A-Z0-9_]*$/),
            description: z.string(),
            public: z.boolean().optional(),
            required: z.boolean().optional(),
            when: WhenSchema.optional(),
          })
          .strict(),
      )
      .optional(),
    cliTools: z.array(z.string()).optional(),
  })
  .strict();

export type Manifest = z.infer<typeof ManifestSchema> & { dir: string };
export type FileEntry = z.infer<typeof FileEntrySchema>;
export type When = z.infer<typeof WhenSchema>;
export type FileClass = FileEntry["class"];

let cache: Map<string, Manifest> | undefined;

/** Loads every module under modules/ except directories starting with "_" (shared partials). */
export function loadManifests(modulesDir = MODULES_DIR): Map<string, Manifest> {
  if (cache && modulesDir === MODULES_DIR) return cache;
  const manifests = new Map<string, Manifest>();
  for (const entry of readdirSync(modulesDir, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith("_")) continue;
    const dir = path.join(modulesDir, entry.name);
    const file = path.join(dir, "module.json");
    if (!existsSync(file)) continue;
    const parsed = ManifestSchema.safeParse(JSON.parse(readFileSync(file, "utf8")));
    if (!parsed.success) {
      const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
      throw new Error(`Invalid manifest ${file}: ${problems}`);
    }
    if (parsed.data.id !== entry.name) {
      throw new Error(`Manifest id "${parsed.data.id}" must match its directory name "${entry.name}"`);
    }
    // The same target or env name may appear more than once when every copy has a `when`.
    const unconditional = <T extends { when?: When }>(items: T[], key: (item: T) => string) =>
      items.filter((item) => !item.when || items.filter((o) => key(o) === key(item)).some((o) => !o.when)).map(key);
    const lists = {
      "files.target": unconditional(parsed.data.files, (f) => f.target),
      "env.name": unconditional(parsed.data.env ?? [], (e) => e.name),
      "linear.statuses.name": (parsed.data.linear?.statuses ?? []).map((s) => s.name),
      "linear.labels.name": (parsed.data.linear?.labels ?? []).map((l) => l.name),
    };
    for (const [field, values] of Object.entries(lists)) {
      const dupes = values.filter((v, i) => values.indexOf(v) !== i);
      if (dupes.length) throw new Error(`Invalid manifest ${file}: duplicate ${field} ${[...new Set(dupes)].join(", ")}`);
    }
    manifests.set(parsed.data.id, { ...parsed.data, dir });
  }
  if (modulesDir === MODULES_DIR) cache = manifests;
  return manifests;
}

/** Modules in a stable order: core, release, stack, then the rest alphabetically. */
export function orderModules(ids: string[], manifests: Map<string, Manifest>): string[] {
  const rank = (id: string) => {
    if (id === "core") return 0;
    const group = manifests.get(id)?.group;
    if (group === "release") return 1;
    if (group === "stack") return 2;
    return 3;
  };
  return [...ids].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}
