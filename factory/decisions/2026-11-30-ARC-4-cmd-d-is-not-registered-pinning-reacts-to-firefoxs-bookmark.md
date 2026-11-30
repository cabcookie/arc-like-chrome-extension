# 2026-11-30 · ARC-4 · The extension does not register Cmd+D; pinning by Cmd+D reacts to the bookmark Firefox's Cmd+D saves

- Decided by: ARC-4 coding agent, from the spike's tests (docs/spikes/shortcuts.md)
- Why: Firefox runs its own Cmd+D before any extension key, so a Ctrl+D command never fires; bookmarks.onCreated sees the bookmark Firefox saves and can move it into the Space folder
- Instead of: registering Ctrl+D through commands, which Firefox accepts and never fires
- Topics: shortcuts, pinning, bookmarks
