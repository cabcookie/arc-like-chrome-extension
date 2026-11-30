# 2026-11-30 · ARC-49 · Deleting a Space closes its tabs itself, after the active Space has moved to another Space and before its container goes

- Decided by: coding agent on ARC-49
- Why: `Spaces.delete` makes the first other Space active (its last used tab is focused, or a new tab opens in it) before it closes the deleted Space's tabs, so a window never loses its last tab to the deletion; closing the tabs in the core, not leaving it to Firefox's removal of the container, means no tab of the deleted Space can survive anywhere, the default container included, and the fake browser in the unit tests shows the same as Firefox
- Instead of: removing the container first and relying on Firefox to close its tabs, then switching Space, which can close a window whose tabs were all in the deleted Space
- Topics: spaces, tabs, containers
