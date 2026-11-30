# 2026-11-30 · ARC-75 · A pinned tab on its pinned page shows the entry's name as its title in Firefox, set by a content script, with `scripting` and the host permission `<all_urls>` granted at install

- Decided by: Carsten
- Why: many pinned pages share one title ("Claude Code"), so Firefox's Ctrl+Tab panel, the tab strip and the window title cannot tell them apart; no WebExtension API sets a tab's title (spike ARC-69, `docs/spikes/tab-titles.md`), so a content script sets `document.title` in the bound tab while it is on its pinned page and gives the page its own title back on drift; the owner chose every site up front, so each pinned tab gets its name without a prompt per site, and accepted that the site can read the name, that Firefox's history stores it as the page's title, and that current users see an update prompt for "Access your data for all websites"
- Instead of: no name in Firefox (option A), or an opt-in per entry behind the experimental-features switch with an optional host permission per site (option B, pm's recommendation)
- Topics: permissions, pinning, tabs, privacy
