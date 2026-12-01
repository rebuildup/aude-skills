# Debug execution reference evidence (#239)

Source links retained from reviewed predecessor 2e07421d; independent review reports HTTP 200 for all eight. Interface documentation is not evidence of actual background behavior. Verify installed versions and native behavior before relying on them.

- [Playwright running tests](https://playwright.dev/docs/running-tests), [dialogs](https://playwright.dev/docs/dialogs), [Electron](https://playwright.dev/docs/api/class-electron).
- [Apple AXUIElement](https://developer.apple.com/documentation/applicationservices/axuielement_h), [ScreenCaptureKit window capture](https://developer.apple.com/documentation/screencapturekit/capturing-screen-content-in-macos).
- [Microsoft WindowPattern](https://learn.microsoft.com/en-us/dotnet/api/system.windows.automation.windowpattern), [Invoke blocking caveat](https://learn.microsoft.com/en-us/dotnet/api/system.windows.automation.invokepattern.invoke), [UI Automation input/capture boundaries](https://learn.microsoft.com/en-us/windows/apps/dev-tools/winapp-cli/ui-automation).

These establish available interfaces and documented limits, not empirical coverage of every app or OS.
