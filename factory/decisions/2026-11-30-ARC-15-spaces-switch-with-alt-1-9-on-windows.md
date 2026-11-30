# 2026-11-30 · ARC-15 · On Windows, Alt+1…9 switches Spaces; macOS keeps Control+1…9 and Linux Ctrl+1…9

- Decided by: Carsten
- Why: on Windows Firefox uses Ctrl+1…9 to select tabs and the extension cannot take it (ARC-4 spike); Alt+1…9 keeps one modifier plus a digit, as on the other platforms
- Instead of: Ctrl+Shift+1…9, or no default key on Windows
- Topics: shortcuts, spaces, requirement-9
