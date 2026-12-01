# 2026-12-01 · ARC-82 · ⌘L opens the command bar while a web page has the keyboard, and ⌘⇧L everywhere (choice 28)

- Decided by: Carsten
- Why: Arc users press ⌘L from habit; Firefox cannot give ⌘L to an extension command, so a content script in every page, which `<all_urls>` already allows, takes it there, and ⌘⇧L is the `commands` key the user can change
- Instead of: ⌘⇧L only, which leaves Firefox's ⌘L untouched and needs no script in every page, but sends Arc users to Firefox's address bar, which searches every Space
- Topics: command-bar, keyboard, shortcuts
