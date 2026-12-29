#!/usr/bin/env bash
# Tests and builds, and publishes the build to the branch "package", which npm installs without building it again:
#   "opensheetmusicdisplay": "github:edsonfeimberg/opensheetmusicdisplay#<commit of the branch>"
# Commits on that branch are never changed: an app that depends on one keeps it.
set -euo pipefail
cd "$(dirname "$0")/.."
source_commit=$(git rev-parse --short HEAD)
if [ -n "$(git status --porcelain)" ]; then
    echo "Commit first: the package says which commit it was built from." >&2
    exit 1
fi
npx vitest run
npm run build:webpack
work=$(mktemp -d)
trap 'git worktree remove --force "$work"' EXIT
git fetch --quiet origin package 2>/dev/null || true
if git rev-parse --verify --quiet origin/package >/dev/null; then
    git worktree add --quiet --detach "$work" origin/package
else
    git worktree add --quiet --detach "$work"
    git -C "$work" checkout --quiet --orphan package-new
fi
git -C "$work" rm -r --force --quiet --ignore-unmatch . >/dev/null
mkdir -p "$work/build/dist"
cp -r build/dist/src "$work/build/dist/src"
cp build/opensheetmusicdisplay.min.js build/opensheetmusicdisplay.min.js.LICENSE.txt "$work/build/"
cp LICENSE AUTHORS FORK.md "$work/"
cp src/Plugins/GuitarPro/LICENSE-guitarpro "$work/"
node -e '
    const { name, version, description, main, types, license, dependencies } = require("./package.json");
    const fields = { name, version: version + "-opusvault." + process.argv[1], description, main, types, license, dependencies };
    require("fs").writeFileSync(process.argv[2], JSON.stringify(fields, null, 2) + "\n");
' "$source_commit" "$work/package.json"
git -C "$work" add --all --force
git -C "$work" commit --quiet -m "Package of $source_commit"
git -C "$work" push --quiet origin HEAD:refs/heads/package
echo "github:edsonfeimberg/opensheetmusicdisplay#$(git -C "$work" rev-parse HEAD)"
