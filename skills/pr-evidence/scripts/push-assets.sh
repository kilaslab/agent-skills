#!/usr/bin/env bash
# Usage: push-assets.sh <slug> <file>...
# Commits the files to the orphan branch pr-assets/<slug> under <slug>/ and pushes it.
# It uses a temporary index, so the working tree and the current branch do not change.
# Prints one image URL per file. Set REMOTE to push to a remote other than origin.
set -euo pipefail

if [ $# -lt 2 ]; then
  echo "usage: push-assets.sh <slug> <file>..." >&2
  exit 2
fi

slug=$1
shift
remote=${REMOTE:-origin}
branch="pr-assets/$slug"
repo=${REPO:-$(gh repo view --json nameWithOwner -q .nameWithOwner)}

for f in "$@"; do
  [ -f "$f" ] || { echo "not a file: $f" >&2; exit 1; }
done

# Git refuses an empty index file, so give it a path that does not exist yet.
tmpdir=$(mktemp -d)
trap 'rm -rf "$tmpdir"' EXIT
export GIT_INDEX_FILE=$tmpdir/index

parent_args=()
if git ls-remote --exit-code "$remote" "refs/heads/$branch" >/dev/null 2>&1; then
  git fetch -q "$remote" "refs/heads/$branch"
  parent=$(git rev-parse FETCH_HEAD)
  git read-tree "$parent"
  parent_args=(-p "$parent")
else
  git read-tree --empty
fi

for f in "$@"; do
  blob=$(git hash-object -w "$f")
  git update-index --add --cacheinfo "100644,$blob,$slug/$(basename "$f")"
done

tree=$(git write-tree)
# The ${a[@]+...} form keeps an empty array safe under set -u in bash 3.2 (macOS).
commit=$(git commit-tree "$tree" ${parent_args[@]+"${parent_args[@]}"} -m "chore: add PR evidence for $slug")
git push -q "$remote" "$commit:refs/heads/$branch"

for f in "$@"; do
  echo "https://github.com/$repo/blob/$branch/$slug/$(basename "$f")?raw=true"
done
