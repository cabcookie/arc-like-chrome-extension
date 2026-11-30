# 2026-11-30 · ARC-13 · Pinning reacts to Firefox's own bookmark: Cmd+D bookmarks, the extension moves it into the Space's folder and binds the tab; unpinning is Remove in Firefox's panel

- Decided by: Carsten
- Why: an extension cannot take Cmd+D (ARC-4 spike); reacting to `bookmarks.onCreated` needs no new permission and works on every page; the star button and the bookmark menu pin the same way; Firefox's panel names the wrong folder and a second Cmd+D opens "Edit bookmark", whose Remove counts as unpin; the setup page explains both differences, and the sidebar's undo still applies
- Instead of: a content script that catches Cmd+D, which needs access to all websites and fails on about: pages and when the URL bar has focus; or a key of the extension's own plus a pin button
- Topics: pinning, shortcuts, requirement-3
