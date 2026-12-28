# Source-native project profile

## Selection and adoption

Apply the [binding contract](forge.md) first. A single delivery skill owns a project.
No setting means the existing GitHub path. Sync keeps GitHub writes and optional
read-only observations. For a new private personal Source project, review this full
.config/forge.json on the default branch before delegation. Replace repo and release.

```json
{"mode":"native","repo":"owner/project","release":"release-1-2-0","delivery":"github-delivery",
 "data":"private-project","ciMilli":2000,"aiMicros":0,"transcripts":false,
 "isolation":"operator-only","repair":false,"coordination":"observe"}
```

This is the trial policy. No operator keys, BYOK, paid overage, external model or transcript
transfer, listeners or automatic edits. Only reviewed project code and public-to-project
Issue/PR intent may be sent to this private forge. Existing basic native bindings keep
the basic route until adoption. No mass enablement. Revert adoption through a reviewed
binding change after draining writers and revoking leases, preserving canonical history.

Run Node on the installed [profile.mts](../scripts/profile.mts) from the repo root.
Pipe a JSON object with main and release entries, each containing sha and jobs (array
of workflow/job names from src ci plan at that exact, trusted base in isolation).
The command checks the existing binding, fetches rules, pins, personal free capacity,
Factory run count and remote tips. It never runs project code. Inputs are evidence,
not authorization. Verify trigger branches, workload trust and source allowlist too.
Recheck on resume, ref drift, limits or settings change. Stop affected features when
evidence is missing. Require overage off, private CI only and a trusted ledger reserving
a worst-case run inside the project budget in milli-minutes before dispatch. The tool
checks remaining capacity only. Never infer an enforceable cap or approval from a plan.
Other billing owners need separate proof.

## Lifecycle

1. Read agent context and the canonical Goal, acceptance, dependencies and prior
   decisions. Bind current refs and reconcile the Issue after every handoff. Keep the operator
   as sole writer on a numbered ticket under this policy. Delegation requires a separate
   adoption decision, runtime proof and [worker admission](worker.md) with an operator-issued lease. Never share login.
2. Attach scope and decision references to the Draft with fixes link. Reproduce
   locally with [typed CI](native-ci.md), collect [Factory observations](factory.md),
   expand the review lanes and preserve current independent review. No AI-only pass.
3. For dependencies use [Stack, Queue and paired contracts](coordination.md).
   The planner accepts numbered and session-bound predecessors. Keep the worker
   boundary even when a stack is recognized. Recheck all affected refs after sync. Queue admission
   and paired landing stay manual or blocked without review and authority fences.
4. Use the exact-head ticket and freeze procedure in [forge](forge.md). No auto-merge
   or repair on release heads. Production landing remains disabled. Only a current
   user decision can authorize release to main, including test projects.

## Measured deltas and remaining gates

- [Workers](worker.md) exercised two child processes and isolated cancellation using
  synthetic credentials. No measured reduction in credential exposure. Human issuance,
  denial, revocation, isolation and audit remain gates.
- [Factory](factory.md) returned no runs. No credit for review or repair savings. The
  same deterministic bug required one repair push and manual review. GitHub reviewer
  quota errors also count as unavailable.
- [CI](native-ci.md) reproduced one hosted failure without a push. A warm local run saved
  one setup and 504 ms in one sample. Direct commands were faster. No measured hosted
  warm-start advantage. GitHub retains Actions. Do not double-run checks for parity.
- [Coordination](coordination.md) saved one manual upper merge with identical tree,
  stopped on conflict and refreshed a stale queued ticket without a manual retry.
  A single paired run identified incompatible private members despite a green-looking
  merge hint. No claim of atomic landing or tested cross-identity isolation.

At the private trial, live rules plus captured job names for b92336b6 and initial main
798e7b10 yielded hosted-candidate for tickets, blocked freeze and zero Factory runs.
Account read-back showed 998561 CI milli-minutes left, zero AI, overage off, charge
and credits used zero. These account snapshots cannot attribute spend to one job.
No equivalent wall-time GitHub benchmark was collected. Do not extrapolate throughput.
