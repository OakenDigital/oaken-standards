# Authoring modules

How to write and change the templates that Oaken Standards generates into projects. Read [design.md](design.md) first for why things work this way.

## Module layout

```text
modules/
  _partials/            # Handlebars partials, available to every template as {{> name}}
  _shared/              # templates shared by several modules (referenced with ../../_shared/...)
  <module-id>/
    module.json         # manifest
    templates/          # one template per generated file, mirroring the target path
```

Directories starting with `_` are not modules.

## Manifest (`module.json`)

| Field | Meaning |
|---|---|
| `id` | Must match the directory name |
| `title`, `description` | Shown by `oaken modules` and `oaken init` |
| `group` | `release` (exactly one per project) or `stack` (at most one) |
| `requires`, `conflicts` | Other module ids |
| `requiresConfig` | Dotted config paths that must be set, e.g. `figma.fileUrl` |
| `files[]` | `template` (relative to `templates/`), `target` (path in the project), `class`, optional `mode` (`"755"` for scripts), `engine` (`"none"` to copy without Handlebars), `when` |
| `files[].when` | `{ "module": id }`, `{ "anyModule": [ids] }`, `{ "notModule": id }`, `{ "config": "dotted.path" }` (truthy; empty arrays are false) |
| `env[].when` | Same shape as `files[].when`; the variable is only listed when it matches |
| `linear.statuses[]` | `name`, `type` (`backlog`/`unstarted`/`started`/`completed`/`canceled`), `order` (global workflow position), `description` |
| `linear.labels[]` | `name`, `color` (`#rrggbb`), `description` |
| `env[]` | `name`, `description`, `public`, `required` (used by `oaken doctor`), optional `when` |
| `cliTools[]` | Command-line tools the module expects |

A module may list the same `target` or env `name` more than once only when every copy has a `when`, so exactly one applies (for example a web and an iOS `SENTRY_DSN`). Two enabled modules may not generate the same target. Shared files (`AGENTS.md`, role docs) belong to `core` and use `{{#if (has "module-id")}}` for module-specific parts.

## File classes

| Class | Use for | Sync behaviour |
|---|---|---|
| `managed` | Anything every project should have word for word: `docs/oaken/**`, `.cursor/rules/oaken-*.mdc`, `.github/workflows/oaken-*.yml`, `scripts/oaken/**` | Overwritten. Hand edits block sync until resolved |
| `block` | Files that mix Oaken text with project text (`AGENTS.md`, `CLAUDE.md`) | Only `<!-- BEGIN:oaken:<id> -->` … `<!-- END:oaken:<id> -->` regions are replaced. Text outside is written once, on creation, and then belongs to the project |
| `scaffold` | Starting points the project owns (`docs/roadmap.md`, `.cursor/environment.json`) | Created once if missing; never touched again, even if deleted |

Managed targets must start with `oaken-`, live under a directory named `oaken/`, or be clearly Oaken-owned, so people can tell what not to edit.

Block ids are lowercase with hyphens, unique per file, and never nested.

## Template context

Templates use [Handlebars](https://handlebarsjs.com/guide/) with HTML escaping off. Every template sees:

| Variable | Example | Notes |
|---|---|---|
| `project.name` | `Ledgerly` | Product name users see |
| `project.internalName` | `Acme Ledger` | Defaults to `project.name` |
| `project.tagline` | `Run your agency…` | Optional |
| `project.focus` | one paragraph | Optional near-term focus; used in PM and Developer prompts |
| `github.repo` / `github.url` / `github.owner` / `github.name` | `example-org/acme-ledger` | |
| `linear.team` / `linear.teamKey` / `linear.project` / `linear.projectUrl` | `Example Team` / `EXM` / `Acme Ledger` | `team` and `teamKey` required; `projectUrl` optional |
| `modules` | `["core", "release-uat", …]` | Prefer the `has` helper |
| `platform` | `web` or `ios` | `ios` when `stack-ios-swiftui` is on. Use `{{#if (eq platform "ios")}}` in shared templates |
| `branches.production` | `main` | |
| `branches.integration` | `uat` | Only set with `release-uat` |
| `branches.base` | `uat` or `main` | **Use this for "branch from" and "PR into"** |
| `domains.production` / `domains.uat` / `domains.local` | URLs | `local` defaults to `http://127.0.0.1:3000` on web and is unset on iOS |
| `commands.install` / `commands.dev` | `pnpm install` / `pnpm dev` | iOS: `scripts/oaken/ios.sh bootstrap` / `scripts/oaken/ios.sh run` |
| `commands.verify` | `["pnpm lint", …]` | Array. iOS: `ios.sh lint`, `ios.sh test` |
| `commands.coverage.command` / `.threshold` | `pnpm test:coverage` / `80` | Optional object |
| `figma.fileUrl` / `figma.fileName` | | Set when `design-lane` is on |
| `postman.workspace` / `.workspaceId` / `.collection` | | Set when `postman` is on |
| `ios.bundleId` / `.scheme` / `.deploymentTarget` / `.teamId` / `.backend` / `.xcodegen` | `com.oakendigital.app` / `App` / `26.0` | Set with `stack-ios-swiftui`. `scheme` defaults from `project.name`; `xcodegen` is false for an existing Xcode project |
| `supabase.localUrl` / `supabase.projects.uat` / `.production` | | Defaults: local URL `http://127.0.0.1:54321` |
| `cloud.nodeVersion` / `cloud.services` / `cloud.cliTools` | `22` / `["docker","supabase"]` / `["supabase","gh"]` | |
| `schedules.pm` / `.ui` / `.dev` / `.testEngineer` | cron strings | |
| `linearCatalog.statuses` / `.labels` | arrays | Statuses and labels from enabled modules, in workflow order |
| `envCatalog` | `[{ name, description, public, required, module }]` | Environment variables declared by enabled modules whose `when` matches |
| `appSettings` | same shape | Only the `public` entries of `envCatalog`: what may go into iOS build settings and the app bundle |
| `oaken.version` / `oaken.packageName` | `0.1.0` / `@oakendigital/standards` | |

## Helpers

| Helper | Example |
|---|---|
| `has` | `{{#if (has "design-lane")}}…{{/if}}` |
| `hasAny` | `{{#if (hasAny "stack-nextjs-supabase" "stack-nextjs-neon")}}` |
| `rule` | `**{{rule}}**` prints `O1`, `O2`, … (counter per file) |
| `eq`, `or`, `and`, `not` | `{{#if (eq branches.base "uat")}}` |
| `join` | `{{join commands.verify " && "}}` |
| `codeList` | `{{codeList cloud.cliTools}}` → `` `supabase`, `gh` `` |
| `json` | `{{json cloud.services}}` |

## Partials

| Partial | Use |
|---|---|
| `{{> linear-access root="../../"}}` | The required order for reaching Linear (MCP, then `LINEAR_API_KEY`, then stop). `root` is the relative path from the generated file to the repo root (`""` for root files, `"../../"` for `docs/oaken/*.md`, `"../../../"` for `docs/oaken/agents/*.md`) |
| `{{> linear-setup-prompt}}` | Agent prompt for creating statuses and labels with Linear MCP. Also printed by `oaken linear-setup` |
| `{{> web-stack}}` | Front end, shadcn and Pro Blocks, secrets, env table (`envCatalog`), tests, deploys, and verify sections shared by both `stack-nextjs-*` modules' `stack.md` |

## Writing rules

- **Links are relative to the generated file.** From `docs/oaken/x.md`, `AGENTS.md` is `../../AGENTS.md` and `docs/roadmap.md` is `../roadmap.md`. From `docs/oaken/agents/x.md`, add one more `../`.
- **Linear operations name both paths.** Write the MCP tool and the fallback together, for example: `list_issues` (Linear MCP) or `node scripts/oaken/linear.mjs list --state "Dev Ready"`. See `docs/oaken/linear-access.md` for the command list.
- **No product content.** No ticket numbers, workspace IDs, product names, or pricing rules. Use config variables. Product rules belong in the project's own `AGENTS.md` sections.
- **Branches come from config.** Never hardcode `uat` or `main`; use `branches.base`, `branches.integration`, `branches.production`.
- **Plain, direct English.** Short sentences. Tables for enumerations. Bold only for the few words a skimming reader must not miss.
- **GitHub Actions expressions must be escaped.** Handlebars treats `{{` as a tag, so write `$\{{ github.head_ref }}` in templates; it renders as `${{ github.head_ref }}`. Shell `${VAR}` is fine as is.
- **Standalone block helpers** (`{{#if}}` alone on a line) leave no blank line. Runs of 3+ blank lines are collapsed on render.

## Generated document map

Templates link to each other, so these paths are fixed. Add new ones here when you add a file.

| Path | Module |
|---|---|
| `AGENTS.md`, `CLAUDE.md` | core |
| `docs/oaken/README.md` (index of everything below) | core |
| `docs/oaken/agent-roles.md` | core |
| `docs/oaken/linear-workflow.md`, `linear-delivery.md`, `linear-access.md`, `linear-setup.md` | core |
| `docs/oaken/definition-of-done.md` | core |
| `docs/oaken/agents/pm.md`, `pm-cron-prompt.md`, `dev.md`, `dev-cron-prompt.md` | core |
| `docs/roadmap.md`, `docs/owners-manual/README.md`, `.github/pull_request_template.md` (scaffold) | core |
| `scripts/oaken/linear.mjs` | core |
| `.cursor/rules/oaken-core.mdc`, `.github/workflows/oaken-check.yml`, `oaken-coverage.yml` | core |
| `docs/oaken/release.md` | release-uat or release-trunk |
| `.github/workflows/oaken-enforce-uat-into-main.yml`, `oaken-create-uat-release-pr.yml`, `scripts/oaken/create-uat-release-branch.sh` | release-uat |
| `docs/oaken/design-lane.md`, `docs/oaken/agents/ui.md`, `ui-cron-prompt.md` | design-lane |
| `docs/oaken/e2e.md`, `docs/oaken/agents/test-engineer.md`, `test-engineer-cron-prompt.md`, `docs/e2e-personas.md` (scaffold) | e2e-lane |
| `docs/oaken/stack.md`, `.cursor/rules/oaken-stack.mdc` | stack-* |
| `docs/oaken/forms.md`, `docs/oaken/product-copy.md` | stack-nextjs-* |
| `docs/oaken/ios-ui.md`, `scripts/oaken/ios.sh`; scaffolds `project.yml`, `App/`, `AppTests/`, `AppUITests/`, `Config/*.xcconfig`, `.swiftlint.yml`, `.swiftformat`, `.gitignore` | stack-ios-swiftui |
| `docs/oaken/supabase.md` | stack-nextjs-supabase |
| `docs/oaken/database.md` | stack-nextjs-neon |
| `docs/oaken/sentry.md` | sentry |
| `docs/oaken/statsig.md` | statsig |
| `docs/oaken/postman.md`, `docs/api/README.md` (scaffold) | postman |
| `docs/oaken/cloud-agents.md`, `scripts/oaken/agent-setup.sh`, `.cursor/environment.json` (scaffold) | cloud-agents |

## Testing a change

```bash
pnpm test            # unit tests + golden output for fixture projects
pnpm test -u         # accept intended changes to golden output, then review the diff
pnpm dev sync --cwd ../some-project --dry-run
```

Golden output lives in `test/__golden__/<fixture>/` and is the easiest way to review exactly what a template change does to real projects.

## Releasing

Add a `## x.y.z` section to `CHANGELOG.md` describing rule changes in plain words; `oaken sync` prints it into project PRs. Then `pnpm version <patch|minor|major>` and push the tag. Patch is wording, minor is a new rule or module, major is a process change people must learn.
