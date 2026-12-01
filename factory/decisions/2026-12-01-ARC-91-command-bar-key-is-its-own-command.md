# 2026-12-01 · ARC-91 · The command bar's key is a command of its own that opens the toolbar popup only while the flag "command-bar" is on, and with the flag off the button's popup says the feature is off

- Decided by: the ARC-91 coding agent, for pm to review in the PR
- Why: a key bound to `_execute_action` opens the popup before the extension can ask the flag, so "open-command-bar" calls `action.openPopup()` from the core instead, at once in the key's handler, since Firefox ESR 140 opens a popup only while it handles the user's input (Firefox 161 also allows it without); Firefox has no API that hides an extension's toolbar button, so the button stays and its popup shows one line instead of the field while the flag is off
- Instead of: `_execute_action` as the key, which would open the popup with the flag off; disabling the button with `action.disable()`, which greys it out with no word on why
- Topics: command-bar, shortcuts, experimental, platform
