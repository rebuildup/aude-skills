# Standard document references: migration checkpoint

Issue #258; candidate branch 258. This is partial implementation evidence, not a completion attestation.

## Scope reached

- Enumerated 474 tree entries at the initial ticket commit (recursive Git tree, not truncated).
- Read all 26 first-party skill entry files and the 26 Markdown documents under their skill folders; migrated cross-skill routes and packaged-document pointers. Read current top-level/prompt/organization/roles/policy/template Markdown in separate batches and migrated known skill references.
- First-party cross-skill links use the canonical upstream HTTPS target so subset installs do not rely on absent sibling folders. Same-skill packaged references remain relative. Historical evidence and upstream vendored copies have not been rewritten.
- Existing code-structure routing checks and affected text-contract cases now check the link form; the earlier workflow failed on exact literal-only routing assertions. The current candidate has not completed CI.
- Not yet complete: comprehensive manual classification of all remaining bare references, historical/current ADR boundary audit, external-target reachability and real partial installation tests, new general reference regression gate and negative/positive controls. No AC-01–05 completion claim.

## Context budget reconciliation

The pre-migration and current sizes are Git blob byte counts from the recursive trees at ticket spec commit and implementation commit 653907753865dae2a266ffe45667ccb605a72922. In the rows below the old cap was exceeded by this migration. Preserve prior headroom by increasing the cap by the observed migration byte delta, with only rounding from the existing baseline formula. No global tolerance increase, removal of prose requirements, or rebaseline of unaffected rows. The final tree contains the additional security-audit reference-document edits but no subsequent SKILL.md edits.

| Skill | Before bytes | After bytes | Migration delta | Previous baseline / cap | Revised baseline / cap |
| --- | ---: | ---: | ---: | ---: | ---: |
| agent-recovery | 14658 | 14845 | +187 | 13364 / 14701 | 13534 / 14888 |
| design-refinement | 6741 | 7256 | +515 | 6146 / 6761 | 6614 / 7276 |
| github-delivery | 31252 | 31914 | +662 | 28464 / 31311 | 29066 / 31973 |
| parallel-orchestration | 19392 | 20345 | +953 | 17809 / 19590 | 18675 / 20543 |
| sandbox-runtime | 6134 | 6481 | +347 | 5861 / 6448 | 6177 / 6795 |
| worktree-workflow | 18401 | 19130 | +729 | 17049 / 18754 | 17711 / 19483 |
| skill-selection | 9820 | 11488 | +1668 | 9962 / 10959 | 11479 / 12627 |
| idea-discovery | 5115 | 5295 | +180 | 4631 / 5143 | 4811 / 5323 |
| orca-frontend | 4349 | 4883 | +534 | 4102 / 4614 | 4636 / 5148 |
| resource-efficiency | 4911 | 5556 | +645 | 4911 / 5423 | 5516 / 6068 |

This budget adjustment explicitly recognizes link markup overhead and the related routing wording correction; actual gate execution remains pending.

## Follow-up audit

All 37 ADRs were scanned for named skill references. ADR-0030's historical name-only rule is explicitly superseded. The current structural gate checks standard Markdown AST links (including reference-style links), source-tree canonical URLs, local anchors, exact known-skill labels, bare first-party skill names and relative-link portability. Its eight initial findings were corrected in commit `4629549`. Generic activity `onboarding`, example filenames for a consumer's own repository, literal commands and metadata are not routing. Historical evidence/audits, test scenarios/fixtures and vendored copies remain evidence or test inputs, not current authoring guidance; they are not rewritten. The gate also inventories source, target, format and candidate resolution in CI. External GitHub file destinations newly linked from the skill corpus were fetched at their recorded ref: writing-discipline, design-discipline, design-intent, composition-review, visual-review and its agent-review-spec, functional-aesthetics-review, lean-proof, mathlib-build, modern-web-guidance and orca-cli (11 successful fetches). Candidate-only upstream references resolve against the candidate tree; after release main links must be verified at their public destination. Existing unrelated third-party web links are outside the newly authored cross-document migration and are not claimed live-verified. A real Skills CLI layout check is added for a single, subset and full skill copy; results depend on CI, not yet claimed.
