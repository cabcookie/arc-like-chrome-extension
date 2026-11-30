# 2026-11-30 · ARC-6 · The command bar is an iframe overlay injected into the page on its shortcut, with the toolbar popup where the page refuses it

- Decided by: the ARC-6 coding agent, for pm to review in the PR
- Why: in Firefox 161 the shortcut grants activeTab, so scripting.executeScript shows a centred iframe of the extension's bar page in about 40 ms with no host permission and no install warning; in an iframe the page cannot read what the user types, while the field placed in the page's DOM leaked every key; Firefox refuses the script on its own pages and the PDF viewer, and the overlay cannot take the keyboard from the URL bar, where the toolbar popup (about 25 ms) opens instead
- Instead of: an extension popup window (about 220 ms, a separate OS window, not placeable on Wayland), the toolbar popup alone (not centred, hangs under its button), the sidebar (not over the page), or a content script on every page (needs <all_urls>, "Access your data for all websites")
- Topics: command-bar, permissions, platform
