# GUI surfaces and non-intrusive Computer Use

Read for actual UI, unexpected dialogs or unavailable background capabilities, not routine CLI debugging. Verify installed provider/OS/application versions, permission and actual effects. Computer Use is an execution interface, not a guarantee of background safety.

## Observation and action are separate capabilities

- Identify target PID/application identity, instance/session, window/surface ID and owner relationship; include transient/child windows and relevant helper/system process dialogs. Refresh identity after navigation, restart or closure; do not address a stale screenshot coordinate.
- Observe supported accessibility/semantic tree, window-specific capture, process/log state and dialog events as needed. Occlusion, minimized windows, custom-drawn controls, secure surfaces and blocked UI threads can defeat any single source. Inspect alternatives; absence from one tree is not absence of UI.
- Prefer a supported semantic action for the identified element, then verified target-scoped event dispatch if required and non-intrusive. Screenshot/coordinate control requires fresh geometry, scale and hit target. Refuse a tool's implicit foreground/activation/global-input fallback unless separately selected and authorized. Do not use private/unsupported injection or security bypass as a default.
- After each consequential action, check expected state, remaining dialogs and ownership. Capture only task-relevant surface, redact secrets/private content. A screenshot is not proof an action was delivered.

## Dialog lifecycle

1. Before launch/action, attach applicable observers or register handlers; maintain a bounded external watchdog/controller that can observe independently of the blocked request. Include startup, errors, crash repair, update/licensing prompts, custom overlays, file picker, save confirmation, menus and OS-hosted alerts when relevant.
2. Classify expected task-owned dialog versus unexpected or protected UI. Record text/role, actual owner and action consequences. Use a known safe action only when its effect is authorized (e.g. close an expected error after evidence, choose a test fixture path, acknowledge a completed test). Do not treat labels like OK/Continue as sufficient authority.
3. If synchronous API/AX/UIA call stalls, inspect other relevant windows/processes/capture through an independent controller with deadline; do not issue concurrent blind retries. A main-thread deadlock may prevent the same provider from responding. Try an equivalent supported background route; if unavailable, consider an existing dedicated session or scoped foreground access under ownership. No automatic restart of a user's app, no generic dialog dismissal.
4. If recovery requires auth/permission/security consent, destructive choice, unknown owner, unavailable native capability or an occupied foreground desktop, leave the unsafe operation pending and report the precise surface, failed route and smallest remaining requirement. Continue other work. Do not auto-accept permission prompts or weaken system protections.
5. Verify expected postcondition and resumed app state, no remaining blocking surface, and preserved unrelated user state. Reconcile any side effects before retry; distinguish actual native UI coverage from mocked or headless coverage.

## Platform routes (examples, not required tools)

| Environment | Prefer | Boundary |
| --- | --- | --- |
| Browser | Headless Playwright/CDP when equivalent; inspect DOM, frame, popup/page and browser dialog events | Register page/dialog handlers before triggering; Playwright may auto-dismiss JS dialogs by default, so test dialog semantics explicitly. Browser chrome/OS dialogs are not necessarily page dialogs. |
| Electron / native hybrid | Renderer/headless tests for renderer semantics; actual app, window-targeted capture and main-process/native automation for native behavior | Playwright Electron does not intercept native dialog APIs; mocks only prove application-side contracts. |
| macOS | App-scoped Accessibility (AXUIElement actions/notifications), ScreenCaptureKit window filtering, supported target-specific event route | AX action availability and TCC, window visibility/session, main-thread response and actual focus behavior vary. AX-invisible sheets or helper alerts require separate observation. Do not equate window capture with background control. |
| Windows | UI Automation control patterns (Invoke/Value/Window) and target-specific capture when supported; independent helper for blocking Invoke | UIA provider can block on modal. Global SendInput/foreground activation is not background control; secure desktop/UIPI/lock constraints must not be bypassed. Some capture providers restore or activate windows; verify. |
| Linux / WSL | Headless/offscreen or existing suitable virtual display when equivalent; app/framework automation or AT-SPI where supported | Wayland compositor/portal and session policies vary. A virtual display does not prove physical/native interaction; WSL is not Windows-native. |

Optional installed Computer Use adapters may combine semantic and visual observation. Check whether their background-only option really refuses fallback; do not install a specific adapter or require an isolated session merely to comply. Native GUI fidelity, permission and focus preservation must be verified on the actual target.

## Official references (checked 2026-12-01; verify current installed behavior)

- [Playwright running tests](https://playwright.dev/docs/running-tests), [dialogs](https://playwright.dev/docs/dialogs), [Electron](https://playwright.dev/docs/api/class-electron).
- [Apple AXUIElement](https://developer.apple.com/documentation/applicationservices/axuielement_h), [ScreenCaptureKit window capture](https://developer.apple.com/documentation/screencapturekit/capturing-screen-content-in-macos).
- [Microsoft WindowPattern](https://learn.microsoft.com/en-us/dotnet/api/system.windows.automation.windowpattern), [Invoke blocking caveat](https://learn.microsoft.com/en-us/dotnet/api/system.windows.automation.invokepattern.invoke), [UI Automation input/capture boundaries](https://learn.microsoft.com/en-us/windows/apps/dev-tools/winapp-cli/ui-automation).

These establish available interfaces and documented limits, not empirical coverage of every app or OS.
