# GitHub-only development source of truth

Status: Required for the release-driven operating model (Issue #266).

## Decision and precedence

GitHub is the sole canonical development and release system. This decision supersedes the planning/control-plane portions of ADR-0014 and ADR-0016 and the frontend-specific portions of ADR-0031; all other guarantees remain in force. The Constitution remains tool-neutral. No external planning system or retired frontend integration is a supported dependency of this framework. Independent execution frontends remain permissible when they do not own canonical state.

## Canonical ownership

- Specs, ADRs, code, durable checkpoints and release decision records: committed Git files and refs on GitHub.
- Implementation scope, acceptance, dependencies, blockers and ticket status: GitHub Issues and native dependency metadata.
- Release scope and target date: GitHub Milestones and linked Issues. Release goal, health, cross-repository coordination and hold/candidate/blocked decisions: one designated GitHub release-tracking Issue or committed release record, linked from the milestone. Record version, reason, blockers, owner and relevant immutable SHA/evidence; do not duplicate independently editable fields.
- Review, integration, validation and authorization: GitHub PRs, Actions and linked evidence; actual availability: GitHub Release and project-defined distribution evidence linked from GitHub.
- Local checkouts, UI state, notifications and external projections are non-canonical. Do not require accounts, connectors, mirrors or synchronization to other systems. GitHub Projects is not required.

## Migration and acceptance

On adoption/re-adoption remove retired framework skills `orca-frontend`, `linear-release-control`, framework-provided `orca.yaml`, Orca catalog selections (including `orca-cli`, `orchestration` and `orca-per-workspace-env` from stablyai/orca), generated routes, obsolete integration configuration and corresponding entries in framework-specific locks. Neither Orca nor Linear is a supported, optional, default or fallback integration. Do not uninstall unrelated user-global software or delete external historical records. Move any outstanding canonical release decisions into GitHub before continuing; never maintain a second editable source of truth. Preserve historical ADRs/evidence as history only. Keep repository-controlled idempotent worktree setup/teardown, deterministic ports, mutable state isolation, adaptive release batching, current-SHA evidence and explicit release-to-main authorization. Worktrunk and plain Git must work without any frontend integration.

Acceptance: active bootstrap, profile, skills, catalog, CI and evals contain no retired integration or dependency; retired paths are absent; GitHub-only planning and recovery contract and worktree lifecycle checks pass. Historical records and explicit migration/negative assertions are exempt from textual absence checks. No release merge without explicit authorization.
