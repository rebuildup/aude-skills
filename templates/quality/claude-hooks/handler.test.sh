#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
hook_script="$script_dir/handler.sh"

tmp_root="$(mktemp -d)"
trap 'rm -rf "$tmp_root"' EXIT

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

# 1. Skips when CLAUDE_CODE_REMOTE is not true (protects local unsandboxed host)
mkdir -p "$tmp_root/local-skip/scripts"
cat <<'EOF' > "$tmp_root/local-skip/scripts/check.sh"
#!/usr/bin/env bash
exit 1
EOF

rc=0
CLAUDE_PROJECT_DIR="$tmp_root/local-skip" CLAUDE_CODE_REMOTE="" bash "$hook_script" || rc=$?
if [ "$rc" -ne 0 ]; then
  fail "expected exit 0 when CLAUDE_CODE_REMOTE is unset, got $rc"
fi

# 2. Returns exit 0 when check.sh passes in remote mode
mkdir -p "$tmp_root/pass-case/scripts"
cat <<'EOF' > "$tmp_root/pass-case/scripts/check.sh"
#!/usr/bin/env bash
echo "all good"
exit 0
EOF

rc=0
CLAUDE_PROJECT_DIR="$tmp_root/pass-case" CLAUDE_CODE_REMOTE="true" bash "$hook_script" || rc=$?
if [ "$rc" -ne 0 ]; then
  fail "expected exit 0 on passing check.sh, got $rc"
fi

# 3. Returns exit 2 with non-empty stdout and stderr on failing check.sh (even when check exits 1)
mkdir -p "$tmp_root/fail-case/scripts"
cat <<'EOF' > "$tmp_root/fail-case/scripts/check.sh"
#!/usr/bin/env bash
echo "no such file or directory: simulated test failure"
exit 1
EOF

stdout_file="$tmp_root/stdout.txt"
stderr_file="$tmp_root/stderr.txt"

for attempt in 1 2 3; do
  rc=0
  CLAUDE_PROJECT_DIR="$tmp_root/fail-case" CLAUDE_CODE_REMOTE="true" \
    bash "$hook_script" > "$stdout_file" 2> "$stderr_file" || rc=$?
  if [ "$rc" -ne 2 ]; then
    fail "expected exit 2 on attempt $attempt, got $rc"
  fi
  if ! grep -q "Checks failed" "$stdout_file"; then
    fail "expected non-empty stdout 'Checks failed' on attempt $attempt"
  fi
  if ! grep -q "simulated test failure" "$stderr_file"; then
    fail "expected check output on stderr on attempt $attempt"
  fi
done

# 4. Fourth consecutive failure breaks loop with exit 0 and explicit BLOCKED systemMessage
rc=0
CLAUDE_PROJECT_DIR="$tmp_root/fail-case" CLAUDE_CODE_REMOTE="true" \
  bash "$hook_script" > "$stdout_file" 2> "$stderr_file" || rc=$?
if [ "$rc" -ne 0 ]; then
  fail "expected exit 0 after exceeding max tries, got $rc"
fi
if ! grep -q '"systemMessage":"BLOCKED:' "$stdout_file"; then
  fail "expected BLOCKED systemMessage on stdout after max tries, got: $(cat "$stdout_file")"
fi

<<<<<<<< HEAD:templates/quality/claude-hooks/handler.test.sh
echo "PASS: claude-stop-hook/handler.test.sh"
========
echo "PASS: claude-hooks/on-stop.test.sh"
>>>>>>>> f77a4ac (fix(repo): guard hygiene for workflows, naming, and contract placement):templates/quality/claude-hooks/on-stop.test.sh
