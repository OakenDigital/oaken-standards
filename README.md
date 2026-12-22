# Oaken Standards

Oaken Digital's engineering and agent standards, packaged so every project starts with the same tech stack, documentation, Linear ticketing, release flow, and agent guardrails.

```bash
pnpm dlx @oakendigital/standards init      # add the standards to a repo (web or iOS)
pnpm dlx @oakendigital/standards init --agent   # same questions, as JSON for an AI agent to ask you
pnpm dlx @oakendigital/standards sync      # update a repo to this version
pnpm dlx @oakendigital/standards check     # what CI runs
```

To start a project from Cursor or Claude Code, tell the agent to **use Oaken Standards**. It runs `init --agent` and asks you the setup questions in its own interface. Install the skill that teaches it this with `pnpm dlx @oakendigital/standards setup-machine --install-skill`.

- **[Getting started](docs/getting-started.md)** — set up your machine, start a new project, add the standards to an existing project, set up cloud agents, set up Linear, update a project, change the standards.
- **[Authoring](docs/authoring.md)** — how modules and templates work, for people changing the standards.
- **[Design](docs/design.md)** — why standards are committed into each project, modules, config, sync rules, rollout plan.
- **[Changelog](CHANGELOG.md)**

## Development

```bash
pnpm install
pnpm verify          # lint, typecheck, test, build
pnpm test -u         # refresh golden output in test/__golden__/ after changing templates
pnpm dev --help      # run the CLI from source
```
