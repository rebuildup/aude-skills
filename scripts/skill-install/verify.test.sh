#!/usr/bin/env bash
# Exercise the installer verifier using isolated, minimal mutations of one valid tree.
set -euo pipefail
D=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$D/../.." && pwd -P)
[ ! -L "$root/.tmp" ] || exit 1
mkdir -p "$root/.tmp"
tmp=$(mktemp -d "$root/.tmp/skill-install-test.XXXXXX")
trap 'rm -rf "$tmp"' EXIT

name=engineering-decisions
skill=".agents/skills/$name"
base="$tmp/valid"
mkdir -p "$base/$skill/references" "$base/.claude/skills" "$base/.codex/skills"
cat > "$base/$skill/SKILL.md" <<'SKILL'
---
name: engineering-decisions
description: Resolve engineering decisions.
---

See [counters](references/counters.md).
SKILL
printf '# Counters\n' > "$base/$skill/references/counters.md"
printf 'Project Skills\n%s    %s\n' "$name" "$skill" > "$base/list-output.txt"
printf '.claude/skills/\n.codex/skills/\n' > "$base/.gitignore"
cat > "$base/skills-lock.json" <<'LOCK'
{"version":1,"skills":{"engineering-decisions":{"source":"rebuildup/aude-skills","skillPath":"skills/engineering-decisions/SKILL.md","computedHash":"abc123"}}}
LOCK

expect() {
  local dir=$1 diagnostic=${2:-} output rc=0
  output=$(bash "$D/verify.sh" --check "$dir" 2>&1) || rc=$?
  if [ -z "$diagnostic" ]; then
    if [ "$rc" -ne 0 ] || [ "$(printf '%s\n' "$output" | tail -n 1)" != PASS ]; then
      printf '%s\n' "$output" >&2
      return 1
    fi
  elif [ "$rc" -eq 0 ] || ! printf '%s\n' "$output" | grep -Fq -- "$diagnostic"; then
    printf 'Expected %s to fail with %s; rc=%s\n%s\n' "$dir" "$diagnostic" "$rc" "$output" >&2
    return 1
  fi
  printf 'PASS %s\n' "$(basename "$dir")"
}

copy() { cp -R "$base" "$tmp/$1"; }
expect "$base"
copy 'My Projects'
expect "$tmp/My Projects"
mkdir -p "$tmp/home"
cp -R "$base" "$tmp/home/project"
HOME="$tmp/home" expect "$tmp/home/project"

copy unterminated-frontmatter
printf '%s\n' '---' "name: $name" 'description: Valid text' > "$tmp/unterminated-frontmatter/$skill/SKILL.md"
expect "$tmp/unterminated-frontmatter" "frontmatter has no 'name' field or is not delimited"

copy mismatched-name
sed 's/^name: engineering-decisions$/name: other-skill/' "$base/$skill/SKILL.md" > "$tmp/mismatched-name/$skill/SKILL.md"
expect "$tmp/mismatched-name" "does not match the directory"

copy unquoted-description
sed 's/^description: .*/description: Use for decisions. Triggers: review, precedence./' "$base/$skill/SKILL.md" > "$tmp/unquoted-description/$skill/SKILL.md"
expect "$tmp/unquoted-description" "description is a bare scalar"

copy empty-hash
sed 's/"abc123"/""/' "$base/skills-lock.json" > "$tmp/empty-hash/skills-lock.json"
expect "$tmp/empty-hash" "skills-lock.json provenance invalid"
copy missing-hash
sed 's/"computedHash"/"computedNote"/' "$base/skills-lock.json" > "$tmp/missing-hash/skills-lock.json"
expect "$tmp/missing-hash" "skills-lock.json provenance invalid"

copy missing-list
rm "$tmp/missing-list/list-output.txt"
expect "$tmp/missing-list" "skills list transcript missing"
copy unrelated-list
printf '%s\n' 'Project Skills' 'other-skill    .agents/skills/other-skill' > "$tmp/unrelated-list/list-output.txt"
expect "$tmp/unrelated-list" "skills list did not report project-scope skill"
copy skipped-skill
printf 'Skipped %s/SKILL.md: YAML parse error\n' "$skill" >> "$tmp/skipped-skill/list-output.txt"
expect "$tmp/skipped-skill" "skills list reported 1 skipped skill"

copy wrong-ignore
printf '.codex/skills/\n' > "$tmp/wrong-ignore/.gitignore"
expect "$tmp/wrong-ignore" "agent link directory .claude/skills exists but is not gitignored"
copy untracked-agent-link
printf '/target/\n' > "$tmp/untracked-agent-link/.gitignore"
expect "$tmp/untracked-agent-link" "agent link directory .claude/skills exists but is not gitignored"

copy missing-reference
rm "$tmp/missing-reference/$skill/references/counters.md"
expect "$tmp/missing-reference" "SKILL.md references absent files"

# The original multi-skill regression is meaningful only if a valid skill
# cannot mask a malformed second skill. Keep the first entry valid.
copy malformed-second-skill
second="$tmp/malformed-second-skill/.agents/skills/onboarding"
mkdir -p "$second"
printf '%s\n' '---' 'name: onboarding' 'description: Use for onboarding. Triggers: setup.' '---' > "$second/SKILL.md"
expect "$tmp/malformed-second-skill" "onboarding: description is a bare scalar"
