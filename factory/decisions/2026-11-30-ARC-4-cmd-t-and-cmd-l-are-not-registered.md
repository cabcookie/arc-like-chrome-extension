# 2026-11-30 · ARC-4 · The extension does not register Cmd+T or Cmd+L; the command bar opens another way

- Decided by: ARC-4 coding agent, from the spike's tests (docs/spikes/shortcuts.md)
- Why: Firefox runs its own Cmd+T (reserved) and Cmd+L before any extension key, so commands on them never fire; a new tab from Cmd+T is adopted into the active Space instead
- Instead of: registering Ctrl+T or Ctrl+L through commands
- Topics: shortcuts, command-bar, spaces
