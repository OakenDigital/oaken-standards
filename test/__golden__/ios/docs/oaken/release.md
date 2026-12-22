# Release flow — uat → main

How code moves from a feature branch to production in Trail Notes. Ticket steps are in [linear-delivery.md](linear-delivery.md).

## Branches

| Branch | Role | Who merges into it | Merge method |
|---|---|---|---|
| `uat` | Integration. The next production candidate | Developers, Test Engineers, agents (by PR) | Squash is fine |
| `main` | Production | Humans only, by promote PR from `uat` | **Merge commit only** |

- Branch feature, e2e, and docs work from an up-to-date `uat`.
- Open every PR **into `uat`**. Never open a feature PR into `main`.
- Never push directly to either branch.

```bash
git fetch origin
git checkout uat
git pull origin uat
git checkout -b <gitBranchName>
# ... work, commit ...
git push -u origin HEAD
gh pr create --base uat --title "<ISSUE-ID>: <summary>" --body "..."
```

**Agents:** always pass `--base uat` to `gh pr create`, or `base_branch: "uat"` in Cursor Cloud (`ManagePullRequest`). Ignore any tool default that points at `main`.

## Promoting to production

A human opens a PR from `uat` into `main` and merges it with **Create a merge commit**.

[`oaken-enforce-uat-into-main.yml`](../../.github/workflows/oaken-enforce-uat-into-main.yml) runs the `require-uat-into-main` check. It fails any PR into `main` whose head is not `uat` or a release branch from the escape hatch below.

The check reads `github.event.pull_request.base.ref`, not `github.base_ref`. With a GitHub stack (feature → `uat` → `main`), `github.base_ref` can report `main` on the feature PR. If you ever see `require-uat-into-main` fail on a PR into `uat`, it is a stack quirk, not a wrong base. Do not stack feature work on an open promote PR.

### Why promotes use merge commits

Feature PRs squash into `uat`. That keeps its history readable.

If a promote also squashes, GitHub writes a new commit on `main` with the same files as `uat` but none of its history. Git no longer sees the two branches as related. The next promote replays old changes and GitHub reports it as CONFLICTING, even when the real change is tiny. Squashing a conflict-fix PR loses history again, so the problem keeps coming back.

**Squash cannot repair shared history. Only a merge commit can.**

## GitHub setup (once per repo)

Do this in **Settings → Rules → Rulesets** after the enforce workflow has run at least once (so its check is selectable).

**Ruleset for `main`:**

1. **New ruleset → New branch ruleset.** Name it `main (promotions only)`. Enforcement: Active.
2. **Target branches:** add `main`.
3. **Restrict deletions** and **Block force pushes:** on.
4. **Require a pull request before merging:** on. Under **Allowed merge methods**, keep **Merge** only. Turn off Squash and Rebase.
5. **Require status checks to pass:** on. Add `require-uat-into-main` (source: GitHub Actions).
6. Save.

**Ruleset for `uat`:** require a pull request, allow **Squash** (feature PRs) and **Merge** (back-merges after a hotfix), restrict deletions, block force pushes. Add the project's CI checks as required.

**Repo settings:**

| Setting | Where | Value |
|---|---|---|
| Allow merge commits | Settings → General → Pull Requests | On |
| Allow squash merging | Settings → General → Pull Requests | On (for feature PRs) |
| Allow GitHub Actions to create and approve pull requests | Settings → Actions → General | On (needed by the release PR workflow) |

The deletion rule on `uat` stops **Automatically delete head branches** from removing it after a promote.

## Escape hatch: conflicting promote

Use this when a direct `uat` → `main` PR is CONFLICTING (usually because an earlier promote was squashed).

1. From the repo root, run:

   ```bash
   ./scripts/oaken/create-uat-release-branch.sh --push --open-pr
   ```

   Or run the **Create uat release PR** workflow ([`oaken-create-uat-release-pr.yml`](../../.github/workflows/oaken-create-uat-release-pr.yml)) from the Actions tab.
2. The script creates `release/uat-into-main-<timestamp>` from `main`, merges `uat` into it (preferring `uat` on conflicts), pushes it, and opens a PR into `main`.
3. Review the PR. Merge it with **Create a merge commit**. Squashing it brings the conflicts back on the next promote.
4. Close the old CONFLICTING direct promote PR.

| Script flag | Effect |
|---|---|
| (none) | Build the branch locally only |
| `--push` | Also push it to `origin` |
| `--open-pr` | Push and open (or find) the PR with `gh` |

If `origin/uat` is already contained in `origin/main`, the script exits without creating a branch.

The enforce check allows heads that start with `release/uat-into-main-` into `main`.

A PR opened by the workflow uses the Actions token, and GitHub does not start other workflows for it. If `require-uat-into-main` stays at "Expected", close and reopen the PR, or run the script locally instead.

## Keeping the integration branch releasable

`uat` is the next production release, not a place to park unfinished work. Merge into it only what could ship in the next promote, including docs and tests.

- Promote `uat` → `main` as a batch when the whole branch is good.
- Do not branch from `main` and PR into `uat` to ship things out of order. It misses commits already on `uat` and causes painful merges.

### Dark launch behind feature flags

When work must merge before users should see it:

1. Put the unfinished, user-visible part behind a feature flag that is **off in production**.
2. Use Statsig gates for dark launches and experiments. See [statsig.md](statsig.md).
3. Turn the flag on when the feature is ready. No cherry-pick to `main` is needed.

**Avoid:** merging half-finished, user-visible work with no flag, then needing to ship a later ticket first. That blocks the promote or forces cherry-picks.

### Backward-compatible changes

Keep database migrations and API shapes backward compatible. Promoting a flagged build must work with the flag off, and the old code must keep working while a migration is applied.

### Database migrations are not applied by deploys

A deploy ships code only. It does not change the production database.

- Apply migrations to each environment by hand after the matching merge.

Say in the PR body when a change includes a migration. Repeat it on the promote PR.

### Emergency fixes only: cherry-pick

Cherry-picking to production is for emergencies, not the normal agent path.

1. Branch from `main` (for example `hotfix/<short-name>`) and cherry-pick the fix.
2. The `require-uat-into-main` check fails for this head by design. A repo admin merges with a ruleset bypass and writes why in the PR.
3. Right away, open a PR from `main` into `uat` and merge it with **Create a merge commit**, so the next promote stays clean.

## Shipping the iOS app

Merging code does not reach users. A build reaches users only after a human uploads it and Apple approves it.

| Step | Who |
|---|---|
| Archive and upload a build to App Store Connect from `uat` | Human (or CI the human set up) |
| TestFlight testing | Human testers |
| Submit the build promoted to `main` for App Review, and release it | Human only |

- Bump `CURRENT_PROJECT_VERSION` in `project.yml` for every upload, and `MARKETING_VERSION` for every release.
- Users keep old versions for months. Backend and API changes must keep working for every app version still in use; remove an old path only after a forced update or once usage is gone.
- Agents never upload builds, change App Store Connect, or submit for review. They prepare the change and the release notes in the PR.
- Signing certificates, profiles, and App Store Connect API keys never go in the repo. See [stack.md](stack.md).
