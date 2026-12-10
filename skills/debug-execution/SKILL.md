---
name: debug-execution
description: Choose a bounded, non-intrusive debugging/verification route (headless, background Computer Use, native GUI, dialogs). Use before launching, observing or interacting with a native app for debugging or smoke tests, even when the user does not name a tool. Not for logic diagnosis or a new verification gate.
---

# Debug Execution

Layer: **Practice**. Preserve behavior and user environment.

## Admission: hard timeout first

**100% deadline-bound process termination is the minimum requirement.** Before launch, establish an independent hard deadline, non-escaping ownership and verified forced termination of the entire run. Refuse unqualified routes. Read [hard timeout](references/hard-timeout.md) when launching or integrating a debug route. A timeout return or later cleanup is not termination. No deadline extension on failure.

## Choose the least intrusive equivalent route

1. Prefer CLI/API, targeted tests, traces and headless/offscreen execution when equivalent.
2. For actual UI use the qualified [background backend](references/background-backend.md) and relevant platform reference, with target-scoped observation and semantic actions. For macOS native GUI, read [macOS](references/macos.md) and the installed official `cua-driver` Skill before choosing the route; Cua Driver is the first recommendation, with qualified agent-desktop/native fallback. Do not wait for the user to name the tool. Live GUI is not headless.
3. Reuse a suitable isolated session when necessary and equivalent. Do not create a VM, extra login session, daemon or automation stack by default. Never fall back to foreground input without explicit current-interaction authorization. This applies to launch and observation as well as interaction: transient activation followed by focus restoration is interference, not success.

**Explicit current-interaction owner authorization is required for real/synthetic OS input, including probes, even in an isolated session; the boundary is equivalent to release→main approval and independent of it.** Activation, focus, clipboard changes and permission requests also require authorization. Read [admission](references/background-backend.md). Unknown route: read-only probe or BLOCKED, not experimental input.

Measure foreground/focus before and after read-only probes and qualified actions; on unexpected change stop that route. Unverified non-interference is not Level 2 proof. Track PID + start identity; cancel/reap only owned processes, never pre-existing user instances.

## Observe the whole relevant UI

Cover main and child windows, popups, menus, sheets, modal dialogs, alerts, startup/crash-recovery and separately hosted/system UI. Register dialog/event observation before triggering a blocking action; use bounded out-of-process observation. On timeout enforce termination, not retries. See [GUI surfaces](references/gui-surfaces.md).

Act only on identified surfaces within authority; no blanket accept/dismiss. Never bypass protected authentication, consent, elevation or security UI. Do not mutate unsaved user data. If blocked, stop safely and continue independent work.

## Evidence and boundaries

Project entrypoints must satisfy [hard timeout](references/hard-timeout.md), admitted actions, ownership, project-local temporary output and observable postconditions. Verify behavior, residual zero and protected user state separately. Mock/headless/capture alone is not native interaction proof. No new full GUI/E2E gate for ordinary tickets.

Peers: diagnosis -> selected debugging skill; stage -> [quality-gate](https://github.com/rebuildup/aude-skills/blob/main/skills/quality-gate/SKILL.md); ownership -> [sandbox-runtime](https://github.com/rebuildup/aude-skills/blob/main/skills/sandbox-runtime/SKILL.md); host -> [execution placement](https://github.com/rebuildup/aude-skills/blob/main/organization/execution-placement.md); recovery -> [agent-recovery](https://github.com/rebuildup/aude-skills/blob/main/skills/agent-recovery/SKILL.md). Prefer version-matched installed copies. Unavailable peers do not confer authority.
