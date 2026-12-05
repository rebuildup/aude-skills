#!/usr/bin/env bash
set -euo pipefail

R=$(cd "$(dirname "$0")/../.." && pwd)

fail() {
  printf 'worktree-lifecycle-contract: FAIL: %s\n' "$*" >&2
  exit 1
}

must_contain() {
  grep -Fq -- "$2" "$R/$1" || fail "$1 missing: $2"
}

# Every frontend must call the same repository-controlled entry points.
must_contain mise.toml '[tasks."worktree:setup"]'
must_contain mise.toml 'run = "bash scripts/worktree/setup.sh"'
must_contain mise.toml '[tasks."worktree:teardown"]'
must_contain mise.toml 'run = "bash scripts/worktree/teardown.sh"'
must_contain .config/wt.toml '[pre-start]'
must_contain .config/wt.toml 'setup = "mise run worktree:setup"'
must_contain .config/wt.toml '[pre-remove]'
must_contain .config/wt.toml 'teardown = "mise run worktree:teardown"'
must_contain orca.yaml 'mise run worktree:setup'
must_contain orca.yaml 'mise run worktree:teardown'
must_contain .gitignore '.tmp/'

# Frontend-specific templates would make worktrees differ by creator.
if grep -Eq 'hash_port|\{\{' "$R/.config/wt.toml"; then
  fail ".config/wt.toml derives values with Worktrunk templates; derive them in scripts/worktree/setup.sh"
fi

# Orca reads .worktreeinclude as literal paths only, and secrets are injected at runtime.
if [ -f "$R/.worktreeinclude" ]; then
  if grep -Ev '^[[:space:]]*(#|$)' "$R/.worktreeinclude" | grep -Eq '[*?[]|^!'; then
    fail ".worktreeinclude uses globs or negation, which Orca skips"
  fi
  if grep -Ev '^[[:space:]]*(#|$)' "$R/.worktreeinclude" | grep -Eq '(^|/)\.env'; then
    fail ".worktreeinclude copies dotenv files; inject secrets at runtime instead"
  fi
fi

# Behavior: deterministic per branch, idempotent, and safe without a prior setup.
[ ! -L "$R/.tmp" ] || fail ".tmp is a symlink"
mkdir -p "$R/.tmp"
tmp=$(mktemp -d "$R/.tmp/worktree-contract.XXXXXX")
trap 'rm -rf "$tmp"' EXIT
git -C "$tmp" init -q -b main
git -C "$tmp" -c user.name=eval -c user.email=eval@example.invalid commit -q --allow-empty -m init
mkdir -p "$tmp/scripts/worktree"
cp "$R/scripts/worktree/setup.sh" "$R/scripts/worktree/teardown.sh" "$tmp/scripts/worktree/"

(cd "$tmp" && bash scripts/worktree/teardown.sh) || fail "teardown fails before setup ran"

git -C "$tmp" switch -q -c 123
(cd "$tmp" && bash scripts/worktree/setup.sh) || fail "setup failed"
first=$(cat "$tmp/.tmp/worktree.env")
(cd "$tmp" && bash scripts/worktree/setup.sh) || fail "setup failed on rerun"
[ "$(cat "$tmp/.tmp/worktree.env")" = "$first" ] || fail "setup is not idempotent"
grep -qx 'WORKTREE_KEY=123' "$tmp/.tmp/worktree.env" || fail "setup did not key the worktree by branch"
port=$(sed -n 's/^PORT=//p' "$tmp/.tmp/worktree.env")
[ "$port" -ge 20000 ] && [ "$port" -lt 30000 ] || fail "port $port outside 20000-29999"
ls "$tmp"/.tmp/worktree.env.* >/dev/null 2>&1 && fail "setup left a temporary file"

git -C "$tmp" switch -q -c 124
(cd "$tmp" && bash scripts/worktree/setup.sh) || fail "setup failed on second branch"
grep -qx 'WORKTREE_KEY=124' "$tmp/.tmp/worktree.env" || fail "setup did not rekey after a branch change"

(cd "$tmp" && bash scripts/worktree/teardown.sh && bash scripts/worktree/teardown.sh) || fail "teardown is not idempotent"

[ ! -e "$tmp/.worktree.env" ] || fail "setup wrote legacy root file"
mv "$tmp/.tmp" "$tmp/saved-tmp"
ln -s "$tmp/saved-tmp" "$tmp/.tmp"
if (cd "$tmp" && bash scripts/worktree/setup.sh); then fail "setup accepted symlinked .tmp"; fi
rm "$tmp/.tmp"
mv "$tmp/saved-tmp" "$tmp/.tmp"

# Exercise actual linked worktrees, including paths with spaces.
mkdir -p "$tmp/.tmp/worktrees"
linked="$tmp/.tmp/worktrees/linked space"
outside="$tmp/outside"
git -C "$tmp" worktree add -q -b linked "$linked"
(cd "$linked" && bash "$R/scripts/worktree/setup.sh") || fail "linked setup rejected"
grep -qx 'WORKTREE_KEY=linked' "$linked/.tmp/worktree.env" || fail "linked key"
git -C "$tmp" worktree add -q -b outside "$outside"
if (cd "$outside" && bash "$R/scripts/worktree/setup.sh"); then fail "outside worktree accepted"; fi
[ ! -e "$outside/.tmp" ] || fail "outside setup wrote state"
git -C "$tmp" worktree remove --force "$outside"
git -C "$tmp" worktree remove --force "$linked"

# Bare repositories must not silently derive a parent as the management root.
bare="$tmp/bare.git"
git clone -q --bare "$tmp" "$bare"
git -C "$bare" worktree add -q -b bare-linked "$tmp/bare-linked" HEAD
if (cd "$tmp/bare-linked" && bash "$R/scripts/worktree/setup.sh"); then fail "bare-derived root accepted"; fi
[ ! -e "$tmp/bare-linked/.tmp" ] || fail "bare setup wrote state"

# A separate Git directory is not the project root.
separate="$tmp/separate checkout"
git init -q -b main --separate-git-dir="$tmp/metadata" "$separate"
git -C "$separate" -c user.name=eval -c user.email=eval@example.invalid commit -q --allow-empty -m init
(cd "$separate" && bash "$R/scripts/worktree/setup.sh") || fail "separate git dir rejected"
[ -f "$separate/.tmp/worktree.env" ] || fail "separate checkout state missing"

printf 'worktree-lifecycle-contract: PASS\n'
