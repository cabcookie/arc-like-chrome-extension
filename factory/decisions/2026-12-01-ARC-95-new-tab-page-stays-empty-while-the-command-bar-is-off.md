# 2026-12-01 · ARC-95 · While the command bar is off, the extension's new tab page stays empty and a new tab of a Space opens without its address, so Firefox's address bar gets the keyboard

- Decided by: the ARC-95 coding agent, for pm to review in the PR
- Why: `chrome_url_overrides` cannot be switched off at run time, so the page is Firefox's new tab page whatever the flag says; Firefox's `tabs.create` without a URL loads that page and selects its address bar, and with the page's own URL leaves the keyboard to the page (`ext-tabs.js` in Firefox 161). So adoption and the sidebar's New tab row open the page with its address only while the flag "command-bar" is on, and the page shows the bar only then; while the flag is off it is an empty page in the sidebar's colours, titled "New tab", with the address bar focused, as close to Firefox's own new tab page as an extension can come. `NewTabAddress` in `src/core/command-bar/new-tab.ts` decides both
- Instead of: a page that shows the "command bar is off" line, as the popup does, or a page that redirects to about:newtab or about:home, which an extension may not load
- Topics: command-bar, experimental, tabs, adoption
