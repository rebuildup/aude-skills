#!/usr/bin/env bash
# Prepare the current worktree. Every worktree frontend (Worktrunk, Orca,
# plain git) calls this through `mise run worktree:setup`, so a worktree ends
# up in the same state no matter which tool created it. Safe to run repeatedly.
set -euo pipefail

root=$(git rev-parse --show-toplevel)
cd "$root"

# Setup detects drift; the frontend must prevent external creation.
common=$(git rev-parse --path-format=absolute --git-common-dir)
primary=$(cd "$(dirname "$common")" && pwd -P)
root=$(pwd -P)
case "$root" in
  "$primary"|"$primary"/.tmp/worktrees/*) ;;
  *) printf '%s\n' "worktree outside project .tmp/worktrees: $root" >&2; exit 1 ;;
esac
[ ! -L "$primary/.tmp" ] && [ ! -L "$primary/.tmp/worktrees" ] && [ ! -L "$root/.tmp" ] || exit 1
mkdir -p "$root/.tmp"
[ "$(cd "$root/.tmp" && pwd -P)" = "$root/.tmp" ] || exit 1
export TMPDIR="$root/.tmp" TMP="$root/.tmp" TEMP="$root/.tmp"

# Derive per-worktree values from the branch, not from a frontend template.
branch=$(git branch --show-current)
key=${branch:-$(git rev-parse --short HEAD)}
checksum=$(printf '%s' "$key" | cksum | cut -d' ' -f1)
port=$((20000 + checksum % 10000))

# Write atomically so a concurrent or interrupted run never leaves a partial file.
tmp=$(mktemp "$root/.tmp/worktree.env.XXXXXX")
trap 'rm -f -- "$tmp"' EXIT
printf 'WORKTREE_KEY=%s\nPORT=%s\n' "$key" "$port" > "$tmp"
[ ! -L "$root/.tmp/worktree.env" ] || exit 1
mv "$tmp" "$root/.tmp/worktree.env"

# Materialize the project toolchain when the project declares one.
if [ -f mise.toml ] && command -v mise >/dev/null 2>&1; then
  if [ -f mise.lock ]; then
    mise install --locked
  else
    mise install
  fi
fi

# Project-specific setup goes below. Keep every step idempotent.
