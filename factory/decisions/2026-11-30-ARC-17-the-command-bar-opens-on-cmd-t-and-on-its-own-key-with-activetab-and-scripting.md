# 2026-11-30 · ARC-17 · The command bar opens on Cmd+T as the extension's new tab page and on its own key over the page; it may use `activeTab` and `scripting`

- Decided by: Carsten
- Why: Cmd+T and its own key give Arc's Cmd+T and Cmd+L; the iframe overlay (ARC-6) keeps what the user types from the page, and `activeTab` with `scripting` reach only the tab the key was pressed in
- Instead of: its own key only, the new tab page only, or a small window under the toolbar button without the two permissions
- Topics: command-bar, permissions, shortcuts
