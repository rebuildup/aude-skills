# Policy and execution verification

Use the commands in [package.json](../package.json) for executable regression tests. These validate scheduler decisions, release/scope records, skill installation, and quality checks; they do not prove that an agent made the correct judgment or that a self-reported record is true.

Repository-wide source and configuration checks:

- `bun run quality:structure` — actual source coverage, parsing and navigable references.
- `bun catalog/validate.mts` — catalog references, single-owner capabilities and registration.
- `bun scripts/quality/check-skill-lock.mts` — installed skill content against its recorded hash.
- `bun scripts/quality/check-context-budget.mts` — policy size against the maintained budget.
- `bash scripts/worktree/lifecycle.test.sh` — actual setup/teardown in a temporary Git repository.
- `bash evals/skills-cli-materialization/controls.sh` — installer validation with valid and invalid input layouts.

For policy judgment, use a representative real task and inspect actions and resulting artifacts against the canonical requirement. A grader that matches prewritten answer lines only tests record syntax, not agent behavior. Do not run such controls as if they were policy acceptance. Preserve reusable executable regressions for actual interfaces; keep individual evaluation plans and results in the task's Issue/PR and project-local temporary workspace.

The [formal model](../formal/README.md) separately checks abstract organizational safety properties, not runtime conformance.
