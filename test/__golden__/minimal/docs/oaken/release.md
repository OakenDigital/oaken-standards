# Release flow — trunk (main)

How code reaches production in Tiny Tool. Ticket steps are in [linear-delivery.md](linear-delivery.md).

## Branches

| Branch | Role | Who merges into it | Merge method |
|---|---|---|---|
| `main` | Production and integration | Everyone, by PR | Squash is fine |

- Branch from an up-to-date `main`.
- Open every PR **into `main`**.
- **Never push directly to `main`.**

```bash
git fetch origin
git checkout main
git pull origin main
git checkout -b <gitBranchName>
# ... work, commit ...
git push -u origin HEAD
gh pr create --base main --title "<ISSUE-ID>: <summary>" --body "..."
```

**Agents:** always pass `--base main` to `gh pr create`, or `base_branch: "main"` in Cursor Cloud (`ManagePullRequest`).

## GitHub setup (once per repo)

In **Settings → Rules → Rulesets**, add a branch ruleset for `main`: require a pull request, require the project's CI checks, restrict deletions, block force pushes.

## Keeping main releasable

Every merge into `main` can ship. Merge only finished work, including docs and tests.

- Put unfinished, user-visible work behind a feature flag that is off in production.
- Keep database migrations and API shapes backward compatible, so the old code keeps working while a migration is applied.
- A deploy does not apply database migrations. Apply them by hand after merge. Say in the PR body when a change includes one.
