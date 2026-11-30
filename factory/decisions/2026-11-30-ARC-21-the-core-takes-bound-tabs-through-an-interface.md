# 2026-11-30 · ARC-21 · Temporary tabs learn which tabs are bound through a BoundTabIds interface that startCore passes in

- Decided by: coding agent on ARC-21
- Why: ARC-20's pinned entries own the bindings and ARC-21 ran beside it, so `TemporaryTabs` asks only `has(tabId)` and reads it each time the list is built; `startCore(adapter, { boundTabs })` passes `NO_BOUND_TABS` until pinned entries provide the real set, which then needs no change in `src/core/tabs/`
- Instead of: temporary tabs reading ARC-20's stored bindings themselves, which couples the two modules to one storage layout
- Topics: tabs, pinning, architecture
