# 2026-11-30 · ARC-21 · Temporary tabs learn which tabs are bound only through a BoundTabIds interface, which the core answers from the pinned entries

- Decided by: coding agent on ARC-21
- Why: the pinned entries own the bindings (ARC-20); `TemporaryTabs` asks only `has(tabId)` and asks again each time it builds the list, so a tab moves between the bound and the temporary tabs as soon as a binding changes, without an event between the two modules; `startCore` answers it with `Pinned.isBoundTab`
- Instead of: temporary tabs reading the stored bindings themselves, which couples the two modules to one storage layout
- Topics: tabs, pinning, architecture
