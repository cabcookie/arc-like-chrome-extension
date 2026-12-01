# 2026-12-01 · ARC-108 · A tab whose opening event comes before the core has started is adopted; only tabs already open when the background script started stay where they are

- Decided by: the ARC-108 coding agent, for pm to review in the PR
- Why: a tab that opens while Firefox has suspended the background script wakes it with its own tabs.onCreated, which arrives before Adoption has read its settings; Adoption keeps such events in order and handles them once started, so the tab is adopted as one that opens while the core runs, unless adoption is off or the tab closed meanwhile. A tab that was open before the background script started sends no such event and stays, as ARC-43 decided; Firefox does not deliver tab events during its own startup (the tabs API is not startup-blocking), so restored tabs are not adopted
- Instead of: dropping events that come before start(), which left a tab from a link in another app outside every Space whenever the background script was asleep
- Topics: tabs, adoption, background
