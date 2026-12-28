# Software Factory handoff (#378)

Only in a native project whose operator has reconciled actual triggers, private data scope,
plan limits and enforced spend caps. [Factory](https://source.tanstack.com/docs/factory)
and [PR agents](https://source.tanstack.com/docs/factory/pull-requests) describe possible
functions. Do not infer activation. Start with operator-configured read-only observations,
no custom agents, personal keys, repair, transcript hooks or auto-merge.

Import factory(policy,snapshot) from [factory.mts](../scripts/factory.mts) in the trusted
Supervisor. See [fixtures](https://github.com/rebuildup/aude-skills/blob/1c3dd164a0bfa564818a13bb95d3e9f1cf47e043/checks/native/factory.test.mts). Resolve the canonical
Issue and fixes link, review the PR body against the Git scope and decision, read
`src factory runs --json id,agent,status,costMicros`, `src pr impact N` and
`src repo architecture --json commit,at,enabled`. Join only source-backed IDs whose detailed
result actually covers the exact repo, item and current base/head. Never synthesize missing
fields, join by number alone, treat completion as a verdict or replay the last green result.
Use one current row per kind or leave unknown. Recollect after any movement.

- At Issue intake record triage, investigation and a minimal reproducer. Record security
  audit and architecture at their own commits. Re-run the same assertion on failing base
  and corrected head. Keep evidence with the Issue and PR.
- Before landing collect scope, value, verification, review, impact and domain signals.
  Only map an explicit clean result to clear. Unknown or adverse signals add lanes and
  require adjudication. Always retain deterministic guard, selected tests and independent
  review. The verified field describes deterministic reproduction only.
- For CI failure only, stop external writers, drain queue and acquire an exclusive lease.
  Confirm repair is project-enabled, covered by hard cost and attempt ceilings, and confined
  to reviewed source paths. Snapshot attempts and cumulative spend from the trusted ledger.
  Reserve worst-case cost before transfer. Unknown billing, infrastructure failure, changed
  tests/settings, conflict or exceeded cap stops automation. No automatic conflict fixes.
  Recheck every resulting path, diff, owner and new tip. Discard stale evidence, repeat
  review and gates. Quarantine violations. No enforceable lease or path fence means no
  transfer. A handoff candidate is advisory. Drain and disable writers before freeze.
  Never transfer release heads. For sync, read optional signals separately, keep all writes
  and verification on GitHub.

## Trial

[Private PR](https://source.tanstack.com/@rebuildup/native-ci-375/pull/2) linked Issue 1.
The PR body scope was reconciled with the additional lock and scope change before landing.
See [reproduction](native-ci.md). The failure was at an intermediate head, not a certified
Factory base/head result. Free plan showed zero included AI, zero credits, overage off.
Run list empty, no model cost measurement. Architecture disabled, commit null, impact off
at 3cf9b35d5bc6d4e7fe113eed10085d0da51fe8c9 and frozen b92336b6c30844d27b950a59bdab86647c38e91c.
One manual repair push and one independent static review. No Factory verdict, automatic
repair, exclusion of concurrent server writers or protected release behavior demonstrated.
No admin settings accessed. Keep #378 open.
