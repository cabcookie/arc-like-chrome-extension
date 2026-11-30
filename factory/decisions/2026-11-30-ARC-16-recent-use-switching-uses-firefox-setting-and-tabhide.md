# 2026-11-30 · ARC-16 · Recent-use switching uses Firefox's "Ctrl+Tab cycles through tabs in recently used order" setting, and the extension hides other Spaces' tabs with the tabHide permission

- Decided by: Carsten
- Why: an extension cannot register Ctrl+Tab and gets no Ctrl release event (ARC-4 spike); Firefox's setting skips hidden tabs, so hiding the tabs of inactive Spaces keeps Ctrl+Tab inside the active Space, as in Arc; the owner approves the new `tabHide` permission with this decision; Firefox shows a one-time notice when tabs are first hidden, and the setup page guides the user to turn the setting on
- Instead of: Firefox's setting alone, which cycles every Space's tabs mixed; or dropping requirement 8
- Topics: shortcuts, permissions, tab-switching, requirement-8
