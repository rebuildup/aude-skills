---
name: debug-execution
description: Choose a non-intrusive execution path for debugging or verification, including headless tests, background Computer Use, native windows, modal dialogs and alerts; avoid stealing the user's desktop or input. Not a new debugging method or verification gate.
---

# Debug Execution

Layer: **Practice**. Preserve the required behavior and the user's working environment.

## Choose the least intrusive equivalent route

1. Prefer CLI/API, targeted tests, traces and headless/offscreen execution when they preserve the behavior being investigated.
2. If actual UI is material, use the real application with target-scoped background observation and semantic actions (Computer Use, accessibility, window capture or supported automation). A live GUI is not headless.
3. If background capability is insufficient, use an existing suitable dedicated display/session or foreground lease only when necessary, equivalent and authorized. Do not create a VM, extra login session, daemon or automation stack by default. Never silently fall back to foreground input.

Do not take the user's focus, pointer, keyboard, clipboard, windows or desktop as incidental resources. Use scoped instance/state and bounded cleanup; do not close or restart unrelated applications. Established authorization/lease is sufficient within its scope; do not ask for routine clicks or repeated approval.

## Observe the whole relevant UI

The target includes main and child windows, popups, menus, sheets, modal dialogs, alerts, startup/crash-recovery UI, file choosers and relevant separately hosted/system UI. Observe actual owner/instance, surface identity, modality, message, actions and state transition; do not assume the main window or accessibility tree is complete.

Register dialog/event observation before triggering a potentially blocking action. Use bounded out-of-process observation and action where a modal blocks the app/main thread. On timeout reconcile surfaces, process and side effects before retry; never treat silence as success or blindly press Enter/Escape. See [GUI surfaces](references/gui-surfaces.md) for platform routes and recovery.

Act only on an identified surface within task authority. A known benign task-owned dialog may be handled autonomously; no blanket accept/dismiss. Never bypass protected authentication, consent, elevation or security UI, or commit destructive/unsaved-data decisions without authority. Preserve evidence and continue independent work if blocked.

## Evidence and boundaries

Verify resulting behavior, dialog disposition and protected user state; record actual route and unmet coverage. A mocked dialog, headless renderer, AX/UIA result or screenshot alone does not prove native GUI interaction. No new full GUI/E2E gate for ordinary tickets.

Cause/reproduction -> selected debugging skill; evidence and stage -> [quality-gate](../quality-gate/SKILL.md); ownership -> [sandbox-runtime](../sandbox-runtime/SKILL.md); host -> [execution placement](../../organization/execution-placement.md); retry/recovery -> [agent-recovery](../agent-recovery/SKILL.md). Read only the applicable owner. No mandatory vendor or runtime dependency.
