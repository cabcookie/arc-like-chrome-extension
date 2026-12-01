# 2026-12-01 · ARC-106 · Firefox's new tab notice offers Keep Changes and Manage New Tabs, and neither disables the extension

- Decided by: pm
- Why: Firefox 161 (its `omni.ja`) and Firefox 140 ESR (the `esr140` branch and the 140.0esr tag) show "Your new tab has changed." with "Keep Changes" and "Manage New Tabs"; `ext-url-overrides.js` sets `preferencesLocation`, so `ExtensionControlledPopup` opens Settings at "New tabs" instead of disabling the add-on, and choosing "Firefox Home (Default)" there deselects the extension's page without disabling it. This corrects the reason given in 2026-12-01-ARC-82-cmd-t-opens-the-command-bar-as-the-new-tab-page.md; that decision, ⌘T opening the command bar as the extension's new tab page (choice 29), stands, and the setup guide still says to keep the change, as "Keep Changes" remains the answer
- Instead of: the ARC-82 entry's reason, that the notice's second button disables the whole extension
- Topics: command-bar, new-tab, firefox
