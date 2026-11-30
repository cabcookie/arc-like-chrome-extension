# 2026-11-30 · ARC-4 · Space switching registers Ctrl+1…9 on Linux and Control+1…9 (MacCtrl) on macOS; Windows needs another modifier

- Decided by: ARC-4 coding agent, from the spike's tests (docs/spikes/shortcuts.md)
- Why: Firefox selects tabs with Alt+1…9 on Linux and Command+1…9 on macOS, leaving those keys free, but uses Ctrl+1…9 on Windows, where an extension command would never fire
- Instead of: Ctrl+1…9 on every platform
- Topics: shortcuts, spaces
