# Native CI and freeze (#375)

For a trusted private project, feed [workflows.mts](../scripts/workflows.mts) JSON on stdin via Node.
Start with a reviewed shared repo. Publish the generated jobs.ts there, then supply its full commit
as pin and regenerate verify.ts and freeze.ts in .source/workflows/. Example input shape:

    {"release":"release-1-2-0","shared":"org/steps","pin":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","trust":"private-isolated"}

Replace the example pin. Review every imported file, allow only this producer with
`src ci source add org/steps`, require commit pins, run `src ci update --pin`, inspect and commit
.source/src.lock and generated tsconfig. Compare the shared job to the reviewed template after
every change. Run `src ci plan` on each target base **before** requiring verify/ticket or
freeze/quality there. Compare those job names with live rules using protectedLane. A new
base missing the definition needs an explicit bootstrap decision. Never relax rules on failure.

The project supplies four package scripts. prepare:ci produces deterministic dist only. Include
all toolchain and build inputs in its cache key or remove caching. guard:ci validates the
restored output independently and runs the same pinned guard against the live diff base.
test:scope executes the project quality profile selected by that diff with a full fallback
for unknown scope. quality:full runs all release checks and distribution smoke. Fail on missing
scripts, dependencies, guard or evidence. Keep tests and verdicts uncached. Use isolated,
secret-free hosted jobs. Forks, different trust levels or unverified writers must not share
private modules or caches. No Nx/Turbo in this workload. Docker unavailable locally, no host
daemon installed. Hosted warm-start snapshots and cache isolation across identities unverified.
For a different runtime, keep the contract, replace the commands and demonstrate both outcomes.

Run `src ci run verify ticket --no-forge-cache` locally. Diagnose with
`src run view ID --log-failed` and `src ci run --repro ID/ticket --no-forge-cache`
in disposable storage. Preserve run/job IDs, findings and logs on the PR. Reproduce only
trusted code without credentials. A local pass never replaces hosted checks. Verify current
head/base, linked issue, approvals and threads, then use an exact-head merge commit and
read both parents. Close a still-open completed issue explicitly. Freeze only after writers
and queue drain. Require independent review and a new current-interaction decision for main.
Verify the tag, downloaded asset digest and consumer smoke before reporting availability.

## Observations, private Bun fixture, 2026-12-28

[Ticket](https://source.tanstack.com/@rebuildup/native-ci-375/pull/2) fixes Issue 1.
The fixture uses direct commands and a digest check in place of project scripts and a full
guard installation. Unauthorized shared import failed planning (2a613841-1861-4d78-b144-2078b96e307f).
After allowlisting, c913559bfbfb3b063172409324609406b4fa3a5e failed in
[32 seconds](https://source.tanstack.com/@rebuildup/native-ci-375/jobs/e022dc2f-2487-46c9-970e-5072513eaefe).
Required check blocked merge. Local --repro returned the identical expected 100, received 99,
zero pushes. The earlier pin 35051e6a7789ebdadf0f9a36592989db1ed9b7b7 was replaced through
742b44c87f670ce3c68219b3db433d3c72927808 by 9e7d332f97bda1973224705bf1c852d643a886ac.
Intermediate cache eb781dd1 missed after scope or bun.lock mutation. A changed test
expected 101 and failed on a hit. Corrupt digest and injected dummy undeclared key each
failed the guard. Final pin and relocated scope produced a fresh 37a096c4 key.
One cold/warm local sample 1881/1377 ms skipped one setup on hit, both ran guard and tests.
Direct build, guard and Bun test took 189 ms on the intermediate fixture. No overall speed
claim or inferred GitHub Actions latency.

[Pass](https://source.tanstack.com/@rebuildup/native-ci-375/jobs/60591436-6616-45dc-a605-d5b4726269b1)
in 23s at 3cf9b35d5bc6d4e7fe113eed10085d0da51fe8c9. Independent Codex static review covered
the pin, lock, digest and unchanged contract. Merge b92336b6c30844d27b950a59bdab86647c38e91c
has first parent 45b4bc890697d2ceda762d96469234b5b9f05d29 and second parent the tested SHA.
Explicit close confirmed. Owner access, required pull, current branch, no skipped checks,
zero required approvals, no conversation requirement. No merge-only enforcement established.
[Freeze](https://source.tanstack.com/@rebuildup/native-ci-375/pull/3) passed in 6s
(76ed806f-776a-c4be-5a09-5599c058767d) yet required check blocked merge because the initial
main 798e7b104b45669828a8aabe978885254c3a18ca lacked the job. No production parity claim.
See [CI](https://source.tanstack.com/docs/ci) and [local execution](https://source.tanstack.com/docs/ci/run-locally).

## Approved private prerelease

Local freeze/quality rejected an injected smoke failure (exit 1) and passed after
restoring the same code (exit 0). Hosted freeze passed. Hosted failing freeze was
not exercised. After explicit approval for this private bootstrap only, the operator
retained required PR and current base, temporarily removed the unavailable check,
merged the approved b92336b6c30844d27b950a59bdab86647c38e91c and immediately restored
and read back freeze/quality with skipped checks disallowed. This exception is not
a normal deployment procedure. Main 3f3e5fb898bc2318b47b9da2798d620d9c3fd25f had
the expected two parents and the tested tree. The downloaded
[prerelease](https://source.tanstack.com/@rebuildup/native-ci-375/releases/tag/v0.1.1-test.1)
price.zip matched the local archive (SHA-256
cf73facc32b3da8a731d49646bb4634ce83014868f74cfc8881c334844ef9a54).
Bun ran the extracted consumer test with one pass, zero failures. No production
distribution, server-enforced merge-only policy or live sync claim.
After restoration the same profile with updated main job evidence and live API
read-back reported both lanes as hosted-candidate. Authorization stayed false.

## Post-bootstrap controls (#375)

- [Freeze trial](https://source.tanstack.com/@rebuildup/native-ci-375/pull/6) at
  3da9e786218f03b9c5c2481c002788ad4e6680ce failed smoke in 9s (38b57e84-7dfa-be93-9af6-d93782221256).
  The required job denied merge. Restored smoke and uploaded dist/digest with the
  native artifact step. Run 99bb5b32-a8e9-9052-cef7-dbbb516e1efc passed in 13s at
  29d4c2b73fdd77e2897b4eb43a452fff3ba80c45. Downloaded artifact b9d7e73d-4cd3-4f09-a723-2a1dbcf526ba
  (two-day retention) contained 871d272f874bf58a287eb9bd0ab32a2b015a32c90e3492a8fcb0c0ba8d17e57a,
  matching SHA-256 of price.ts at that commit. Closed without merging.
- On release-0-1-1 require one approval, dismiss stale approvals, require resolved
  conversations, current branch and verify/ticket. [PR 5](https://source.tanstack.com/@rebuildup/native-ci-375/pull/5)
  passed CI yet src ci checks 5 explicitly required one more approval. No approval was cast.
  A separate [thread](https://source.tanstack.com/@rebuildup/native-ci-375/pull/7#comment-19)
  on release-0-1-3 isolated conversation enforcement at the identical head. May merge
  changed yes → no → yes when opened then resolved. Closed without merging.
  Neither positive human approval nor stale approval invalidation was exercised.
- Generate preflight.ts via guardProbe(fullBaseSha, 'guard-probe-375') in
  [workflows.mts](../scripts/workflows.mts). Use only for an isolated trial with that
  base fetched. Run src ci run preflight tools --no-forge-cache and compare the push
  on the probe branch. Local guard 0.2.0 passed against 3f3e5fb898bc2318b47b9da2798d620d9c3fd25f.
  In a second local run on ticket 4 an ad hoc staged scope-control.json caused AG-DOC-002
  and exit 1. Clean index passed. No quality profile was present (AG-CI-002 advisory).
  [Hosted preflight](https://source.tanstack.com/@rebuildup/native-ci-375/ci/c0cd23ff-7e75-18c9-7152-f68bb347b630)
  at 9722ced315de3a3a64a552ea5edd8d4664b70c22 reported guard missing, exit 127.
  Keep hostedGuard false. Provision pinned tools, rule roots and a trusted clean index
  before relying on hosted enforcement. Never upload personal rules or credentials.
  A hosted-candidate lane only describes CI planning. Check the branch policy separately.
