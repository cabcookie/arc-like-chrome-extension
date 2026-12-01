# 2026-12-01 · ARC-94 · The command bar's overlay is a script injected into the key's tab, and the ⌘L script is registered at run time only while the flag "command-bar" is on

- Decided by: the ARC-94 coding agent, for pm to review in the PR
- Why: with the flag off, no script of ours takes ⌘L, so Firefox keeps it, as with the split pair's click watch (ARC-85); the overlay's script (`content-scripts/command-bar-overlay.js`) is injected with `scripting.executeScript` only when a key asks for the bar, and its result says whether the bar's field got the keyboard: after `frame.focus()` alone the page's `document.hasFocus()` is false while Firefox's address bar keeps it (ARC-6), and the core then opens the toolbar popup; only http, https and file pages are tried, so the popup opens at once on Firefox's own pages, as Firefox ESR 140 needs
- Instead of: a script in every page that holds the overlay and asks the core for the flag on each ⌘L, or the bar page reporting the lost focus by a message of its own
- Topics: command-bar, experimental, permissions, keyboard
