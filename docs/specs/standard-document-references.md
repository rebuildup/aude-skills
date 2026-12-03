# Standard document references — specification

Status: accepted product requirements (2026-12-03 owner instruction); implementation pending.
Tracking: [#258](https://github.com/rebuildup/aude-skills/issues/258).
Target: release-0-15-3, based on released v0.15.2. No dependency on skill-graph.

## Goal and non-goals

Every authored reference that directs a reader or agent to another skill or document is a real, navigable standard Markdown link. A skill consumer must be able to follow the intended reference without guessing a name, installing a proprietary plugin, or interpreting custom metadata. Preserve the existing meaning, conditions, authority, progressive disclosure, license and release boundaries. Do not turn every mention into a mandatory load, rewrite historical evidence, modify third-party vendored content directly, or introduce a new link syntax.

## User stories and acceptance scenarios

- US1 (P1): An agent reading any distributed skill can follow every explicit reference to a related skill/document. Given a cross-skill routing instruction containing only a code-formatted name, when the migration is complete, the instruction has a standard link to the exact authoritative target, with the same applicability.
- US2 (P1): A consumer who installed only a subset can still navigate the source. Given a sibling skill or repository document absent from the installed directory, its link reaches the canonical upstream location without assuming the other skill is installed. Given an included reference document, its relative path works in the actual distributed layout.
- US3 (P1): A contributor cannot regress to bare routing strings or broken links. Given a newly added explicit unlinked reference or an invalid target/anchor, the repository's deterministic gate rejects it with source location and target; a valid linked reference passes.
- US4 (P2): A downstream agent can consume the links using ordinary Markdown reading and ordinary links without skill-graph or any custom metadata.

## Functional requirements

- FR-01 Inventory every first-party authored current Markdown surface: all SKILL.md, packaged references and other authored guidance, README, root/prompt/templates, current policies/specs/ADRs and generated source templates that emit references. Include every explicit cross-skill or document reference, including existing links. Historical immutable evidence and untouched vendored files are separately classified; no silent scope omission.
- FR-02 Convert all bare explicit references (including inline-code skill names and named external skills used as routing references) to standard Markdown links. A name in literal CLI commands, identifiers, data, frontmatter or illustrative code is not prose routing; do not alter executable syntax. Lists and tables that direct readers to skill documents are routing. Preserve text meaning, applicability, distinctions, anchors and original link targets where correct.
- FR-03 Resolve real canonical target and origin from the repository/source catalog; never fabricate a URL or select a different skill by same-name collision. For references across independently installed skills or repository-only files, use canonical absolute HTTPS links to upstream files, optionally alongside a valid local link where useful. Use relative links for files guaranteed to be packaged together (including same-skill references). Internal repo-only links outside distributed documents may be relative. Do not embed machine-specific absolute paths or make a moving upstream URL silently replace a version-matched installed source; document source/revision semantics and prefer the local matching copy when applicable. Preserve explicit historical revision pins.
- FR-04 Existing metadata.requires-skills is at most a compatibility/install-selection mechanism, not the sole reference route. Every corresponding human/agent routing obligation must have a standard link in prose. Reconcile installation closure separately; do not break published compatibility or add new proprietary syntax or require skill-graph.
- FR-05 Audit all authored references with a per-file source/target/format/distribution reachability record; distinguish deliberate nonreferences and historical/vendor exemptions with reason. Do not blanket-exempt SKILL.md or a directory of current guidance. Existing external references that cannot be verified must be recorded and resolved or explicitly blocked, never counted as verified.
- FR-06 Extend existing structure/Markdown gates rather than create redundant infrastructure: parse Markdown structurally; detect unlinked known-skill prose routing (including code-formatted names outside code blocks), wrong targets, broken local links/anchors, and distribution layout violations. Deterministic scanner may use an explicit narrowly justified nonreference classification for ambiguous prose; no broad suppression. Add regression controls for actual migrated source cases and legitimate literals.
- FR-07 Maintain rule in CONTRIBUTING/current source authoring guidance and reference it from relevant skill authoring/selection policy. Reconcile README, PROMPT, catalog and templates; no root-context duplication. Changes to upstream third-party skills, if needed, are tracked upstream with verified source; do not edit vendor copies or falsify lock hashes.
- FR-08 All required links must work in source checkout and installed subset layout. Verify representative full and partial installation materializations with the real supported installer or its actual produced layout; source candidate upstream links not yet public must resolve in candidate tree and be verified at release, not reported as live prematurely.

## Acceptance criteria / proof

- AC-01 Complete inventory and before/after counts by category; 0 unlinked explicit references in first-party current scope, 0 unresolved/broken in-scope local targets, 0 silent exclusions. All remaining bare known names classified as literals/nonreferences, with auditable rationale.
- AC-02 All published skill folders audited; representative single-skill/subset/full layouts resolve local packaged and canonical remote targets; external unverified entries explicitly reported and not passed.
- AC-03 Negative mutation controls (bare routing, wrong target, missing anchor, nonportable sibling link) fail with specific diagnostics; positive controls (valid links, literal code/metadata, correct packaged links) pass.
- AC-04 Affected structure/reference checks, local regression tests and relevant context-budget checks pass on current ticket SHA. Existing heavier release-wide validation stays at freeze. Evidence records commands, counts, source/target identities and any unperformed verification.
- AC-05 No new dependency on skill-graph, new metadata, custom format, broad suppressions or quality regressions. Current public install contract remains coherent.

## Plan and work units

1. Inventory and classify all authoritative current source surfaces; establish expected target map and distribution contract (FR-01/03/05).
2. Migrate all first-party routing references; update authoring and install guidance, preserve vendor locks and historical evidence (FR-02/04/07).
3. Extend existing gate and prove negative/positive cases; verify actual install layouts (FR-06/08).
4. Reconcile current release branch, review whole-scope evidence against AC-01–05 and land through normal ticket workflow. Release candidate and public publication remain separate approval boundaries.

These are mandatory requirements, not optional recommendations; if scope requires subtickets, maintain complete traceability and do not close #258 until all criteria hold.
