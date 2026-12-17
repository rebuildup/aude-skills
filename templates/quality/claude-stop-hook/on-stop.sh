#!/usr/bin/env bash
set -u

# Claude Code Stop hook adapter.
# Runs scripts/check.sh in isolated remote/cloud sessions and maps failures to exit 2
# so Claude Code sends the agent back to fix failing checks instead of stopping on exit 1.

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

project_dir="${CLAUDE_PROJECT_DIR:-$PWD}"
if ! cd "$project_dir"; then
  echo "Unable to enter CLAUDE_PROJECT_DIR: $project_dir" >&2
  echo "Checks failed"
  exit 2
fi

state_dir="${AUDE_STOP_HOOK_STATE_DIR:-$project_dir/.tmp/claude-stop-hook}"
mkdir -p "$state_dir"
log_file="$state_dir/check.log"
tries_file="$state_dir/check.tries"
max_tries="${AUDE_STOP_HOOK_MAX_TRIES:-3}"
check_script="${AUDE_STOP_HOOK_CHECK_SCRIPT:-scripts/check.sh}"

case "$check_script" in
  /*) check_path="$check_script" ;;
  *) check_path="$project_dir/$check_script" ;;
esac

if [ ! -f "$check_path" ]; then
  echo "Missing check script: $check_path" >&2
  echo "Checks failed"
  exit 2
fi

if BASH_ENV="" bash "$check_path" > "$log_file" 2>&1 < /dev/null; then
  rm -f "$tries_file"
  exit 0
fi

echo "try" >> "$tries_file"
tries="$(wc -l < "$tries_file" | tr -d '[:space:]')"

if [ "$tries" -gt "$max_tries" ]; then
  rm -f "$tries_file"
  # Exit 0 only to break infinite retry loops; explicitly mark BLOCKED (never PASS)
  # so the agent does not claim completion or mark the PR ready while CI blocks merge.
  printf '{"systemMessage":"BLOCKED: %s is still failing after %s tries. Do not claim done or mark PR ready; report the failure and remaining blocker."}\n' \
    "$check_script" "$max_tries"
  exit 0
fi

echo "$check_script failed (attempt $tries/$max_tries):" >&2
tail -n 80 "$log_file" | tail -c 8000 >&2
echo "If a check is wrong or something is unreachable, do not work around it. Report the blocker." >&2
# Non-empty stdout prevents Claude Code from misinterpreting "no such file" in stderr as a missing hook.
echo "Checks failed"
exit 2
