#!/usr/bin/env bash
# Build a release/uat-into-main-* branch that merges
# origin/uat into origin/main, resolving conflicts in favor of
# uat (the releasable integration branch). Use it when a direct
# uat -> main PR is CONFLICTING.
#
# Usage:
#   ./scripts/oaken/create-uat-release-branch.sh
#   ./scripts/oaken/create-uat-release-branch.sh --push
#   ./scripts/oaken/create-uat-release-branch.sh --push --open-pr
#
# Merge the resulting PR with "Create a merge commit". Squashing it brings the
# conflicts back on the next promote. See docs/oaken/release.md.
set -euo pipefail

INTEGRATION="uat"
PRODUCTION="main"
PREFIX="release/${INTEGRATION}-into-${PRODUCTION}-"

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

PUSH=0
OPEN_PR=0
for arg in "$@"; do
  case "$arg" in
    --push) PUSH=1 ;;
    --open-pr) OPEN_PR=1; PUSH=1 ;;
    -h|--help)
      sed -n '2,13p' "$0"
      exit 0
      ;;
    *)
      echo "Unknown arg: $arg" >&2
      exit 2
      ;;
  esac
done

STAMP="$(date -u +%Y%m%d%H%M%S)"
BRANCH="${PREFIX}${STAMP}"

git fetch origin "$PRODUCTION" "$INTEGRATION"

if git merge-base --is-ancestor "origin/${INTEGRATION}" "origin/${PRODUCTION}" 2>/dev/null; then
  echo "origin/${INTEGRATION} is already in origin/${PRODUCTION}. Nothing to promote."
  echo "No release branch created."
  exit 0
fi

# Detached worktree so the caller's checkout is not disturbed.
WORKTREE="$(mktemp -d "${TMPDIR:-/tmp}/oaken-release.XXXXXX")"
cleanup() {
  cd "$ROOT"
  git worktree remove --force "$WORKTREE" 2>/dev/null || rm -rf "$WORKTREE"
  git worktree prune 2>/dev/null || true
}
trap cleanup EXIT

git worktree add -B "$BRANCH" "$WORKTREE" "origin/${PRODUCTION}"
cd "$WORKTREE"

# Prefer the integration branch on content conflicts.
set +e
git merge --no-edit -X theirs "origin/${INTEGRATION}"
MERGE_STATUS=$?
set -e

if [[ "$MERGE_STATUS" -ne 0 ]]; then
  # Remaining unmerged paths (delete/modify and similar): take the integration side.
  # A while-read loop instead of mapfile keeps this working on macOS bash 3.2.
  while IFS= read -r path; do
    [[ -n "$path" ]] || continue
    if git cat-file -e "origin/${INTEGRATION}:${path}" 2>/dev/null; then
      git checkout --theirs -- "$path"
      git add -- "$path"
    else
      git rm --quiet -- "$path"
    fi
  done < <(git diff --name-only --diff-filter=U || true)
  if [[ -n "$(git ls-files -u)" ]]; then
    echo "Unmerged paths remain after preferring ${INTEGRATION}:" >&2
    git ls-files -u >&2
    exit 1
  fi
  git commit --no-edit -m "Merge origin/${INTEGRATION} into ${BRANCH} (prefer ${INTEGRATION} on conflicts)"
fi

echo "Created local branch ${BRANCH}."

if [[ "$PUSH" -eq 1 ]]; then
  git push -u origin "HEAD:refs/heads/${BRANCH}"
  echo "Pushed origin/${BRANCH}"
fi

if [[ "$OPEN_PR" -eq 1 ]]; then
  if ! command -v gh >/dev/null 2>&1; then
    echo "gh is not installed. The branch is pushed; open a PR into ${PRODUCTION} from ${BRANCH} in GitHub."
    exit 0
  fi
  TITLE="Release: ${INTEGRATION} → ${PRODUCTION} (pre-resolved conflicts)"
  BODY="$(cat <<EOF
## Summary
- Unblocks a conflicting \`${INTEGRATION}\` → \`${PRODUCTION}\` promote. This branch starts from \`${PRODUCTION}\` and merges \`${INTEGRATION}\`, preferring \`${INTEGRATION}\` on content conflicts.
- **Merge this PR with "Create a merge commit".** Squashing it loses shared history and the next promote conflicts again.

## After merge
- Close any open direct \`${INTEGRATION}\` → \`${PRODUCTION}\` PR that is still CONFLICTING.
- Apply any database migrations included in this release (see docs/oaken/release.md).
EOF
)"
  EXISTING="$(gh pr list --base "$PRODUCTION" --head "$BRANCH" --state open --json url --jq '.[0].url' 2>/dev/null || true)"
  if [[ -n "${EXISTING:-}" ]]; then
    echo "PR already open: ${EXISTING}"
  else
    if ! gh pr create --base "$PRODUCTION" --head "$BRANCH" --title "$TITLE" --body "$BODY"; then
      echo "gh pr create failed (often token scope). The branch is on origin: ${BRANCH}"
      echo "Open the PR into ${PRODUCTION} in the GitHub UI."
    fi
  fi
fi

echo "Done. Branch: ${BRANCH}"
