# Spike: show a pinned tab's own name in Firefox's Ctrl+Tab preview (ARC-69)

The owner's wish: while a bound tab is on its pinned page, Firefox's Ctrl+Tab panel, the tab strip and the window title show the pinned entry's name instead of the page's title. Once the tab drifts, the page's own title comes back. Many pages share one title: every Claude Code session is called "Claude Code".

**Recommendation:** build it as **an opt-in per entry, behind the experimental-features switch**, with a host permission the user grants **per site** when they turn it on (option B below). No WebExtension API sets a tab's title, so the only way is a script in the page that sets `document.title`. It works: the name reaches the Ctrl+Tab panel, the tab strip and the window title, holds against pages that keep changing their title, and the page's own title is back 5 to 28 ms after a drift. But it has costs that the owner should weigh: the page itself can read the name, Firefox's history stores the name as the page's title, and the script needs a guard against pages that fight back, or it hangs the page. If those costs are not worth a nicer Ctrl+Tab panel, the answer is option A, "don't do it".

Evidence comes from three sources, named at each answer:

- **Run:** a throwaway probe extension and a Marionette runner against Firefox 161.0, headless, on Linux. The probe holds one binding per test page, renames the tab on load with `scripting.executeScript`, and restores the page's title on drift. The runner reads what Firefox shows from the browser's own side (`tab.label`, the Ctrl+Tab panel's previews, the window title, Places history). Test pages on a local server stand in for the real sites. The probe code is not part of this PR (the ticket keeps product code out); its two content scripts are quoted at the end.
- **Source:** the files inside Firefox 161's `omni.ja` and `browser/omni.ja` (WebExtension schemas, `Tabbrowser.sys.mjs`, `browser-ctrlTab.js`, `Extension.sys.mjs`, `extensions.ftl`, `greprefs.js`).
- **Not run:** Firefox ESR 140, macOS and Windows, a screen reader, and the real claude.ai and GitHub (this session's network does not reach them; the test pages copy how they change their titles).

## 1. Can any WebExtension API change the title Firefox shows?

**No.** The Ctrl+Tab panel takes each preview's text from the tab's label (`browser-ctrlTab.js`: `aPreview._label.setAttribute("value", aTab.label)`), and the tab strip shows the same label. `Tabbrowser.setTabTitle()` sets the label from `browser.contentTitle`, the page's `document.title`, and falls back to the URL when the page has none. The window title is built from the same content title (`getWindowTitleForBrowser`). Nothing in between reads a value an extension can set.

The APIs checked, in Firefox 161's schemas and in the run:

| API | What it sets | Changes the Ctrl+Tab preview? |
| --- | --- | --- |
| `tabs.update` | `active`, `autoDiscardable`, `highlighted`, `loadReplace`, `muted`, `openerTabId`, `pinned`, `successorTabId`, `url`: no title | No |
| `tabs.create({ discarded: true, title })` | The label of a tab that is not loaded yet. The run created one titled "Name for a discarded tab"; once selected and loaded, its label became the page's "Claude Code". | Only until the tab loads |
| `windows.update({ titlePreface })` | A prefix for the window title, for the whole window. The run's window title became "[Work] Claude Code — Mozilla Firefox"; the tab's label stayed "Claude Code". | No |
| `tabGroups.update({ title })` | The label of a tab group, not of a tab | No |
| `sessions.setTabValue` | A value stored with the tab, never shown | No |
| `action.setTitle`, `sidebarAction.setTitle` | The toolbar button's and the sidebar's titles | No |
| `contextualIdentities.update({ name })` | The container's name, shown in the URL bar, not in the tab's title | No |

ESR 140 was not run. Its WebExtension API is a subset of Firefox 161's, so it has no title setter either.

## 2. The content-script way

The probe injects a script into the bound tab when its pinned page has loaded. The script sets `document.title` to the entry's name and watches `<head>` with a `MutationObserver`. When the page sets its own title, the observer keeps that title for later and sets the name again.

What Firefox showed with the script in place (Run):

| Where | Shows |
| --- | --- |
| Ctrl+Tab panel's previews (`ctrlTab.previews`) | "ARC-69 spike session", "Website session", "New Tab": the two pinned "Claude Code" pages under their entries' names |
| Tab strip (`tab.label`) | "ARC-69 spike session" |
| Window title | "ARC-69 spike session — Mozilla Firefox" |
| `tabs.Tab.title` for any extension | "ARC-69 spike session" |

The page loads with its own title first. In the run the tab showed the URL at 0 ms, "Claude Code" at 39 ms and the name at 69 ms after the tab opened; the injection call took 18 to 30 ms. A content script registered for the pinned site's origin at `document_start` would set the name before the page's own title shows, but would run on every page of that origin and must check the URL itself. That is a choice for the build.

### Permissions

The script needs `scripting` and a host permission for each pinned site. `activeTab` does not help: Firefox grants it only after the user clicks the toolbar button, a context menu or a keyboard command in that tab, not when a bound tab loads.

What Firefox says, from its own formatter (`ExtensionData.formatPermissionStrings`, Run):

| Manifest | Prompt | Text |
| --- | --- | --- |
| `"permissions": ["scripting"]` | none | `scripting` asks no prompt |
| `"host_permissions": ["<all_urls>"]` | at install, and as an update prompt for users who already have the extension | "Access your data for all websites" |
| `"host_permissions"` naming sites | at install | "Access your data for claude.ai", "Access your data for github.com", or "Access your data for sites in the github.com domain" for `*.github.com` |
| `"optional_host_permissions": ["*://*/*"]`, then `permissions.request({ origins: ["*://claude.ai/*"] })` when the user turns the name on | at that moment, with Allow and Deny | "Browse-like-with-Arc requests additional settings", "Access your data for claude.ai" |

Pinned sites are the user's, so the manifest cannot name them in advance: the choice is `<all_urls>` up front or a request per site at the moment the user wants it. In Manifest V3, Firefox 161 grants a manifest's host permissions at install (`extensions.originControls.grantByDefault` is `true` in `greprefs.js`), and the user can withdraw them per site in the Extensions panel. An optional permission adds no install prompt and never blocks an update. `permissions.request` must be called from a user's click; a click in the sidebar should count, but that was not run here. Not checked on ESR 140: `optional_host_permissions`.

### Pages that keep setting their title

The test pages copy what claude.ai and GitHub do (Run, 3 to 10 s each):

| Page | What it does | What the tab showed |
| --- | --- | --- |
| Chat app | Sets its title every 250 ms ("Claude Code", "(1) Claude Code") | The name 100 % of the time after it appeared; 39 re-sets in 10 s, 3 ms of the observer's own time |
| GitHub-like | Replaces the whole `<title>` element every 500 ms | The name 100 % of the time after it appeared |
| Busy page | Sets its title 20 times a second | The name throughout; 198 re-sets in 10 s, 9 ms of the observer's own time |
| Page that fights back | Watches its own `<title>` and resets it whenever it changes | See below |

The tab never flickered back to the page's title: the observer sets the name again before Firefox reports the change to the parent process, so the label changed exactly once, to the name.

**CPU.** For the busy page, the content process used 11.0 to 11.6 ms of CPU per second with the script and 7.6 to 7.9 ms without it (5 rounds of 10 s each, order alternated). That is about 3.5 ms more per second, a third of a percent of one core, for a page that changes its title 20 times a second. For a page like the chat app it is lost in the noise.

**A page that fights back hangs without a guard.** The page's observer and ours set the title in turn without end: 759,285 rounds in 3 s, the page's process at 100 % of one core, and the extension's calls to that tab no longer answered. The tab kept the page's own title. With a guard that gives up after 20 re-sets within one second, the script stopped after 21, gave the page its title back, and the process used 0.7 ms of CPU per second. The build needs this guard. A site that fights back keeps its own title; that is the right outcome.

### Pages where it cannot run

In the run, `scripting.executeScript` answered "Missing host permission for the tab" on `about:blank`, `about:newtab`, `view-source:`, the PDF viewer, reader view (`about:reader`), a `file:` page, and a page on a domain in `extensions.webextensions.restrictedDomains` (the run added `localhost` to that list to stand in for addons.mozilla.org, which is on it by default with accounts.firefox.com, support.mozilla.org and others). On `about:preferences` it answered with no error but ran in no frame, and the title stayed "Settings". In every case the tab keeps the page's own title, which is harmless: pinned entries are web pages.

### Side effects

- **The page can read the name.** A test page that read `document.title` 1.5 s after loading got "Secret project name", the entry's name (Run). The site's own scripts can send it home, and analytics scripts often send the page title. The name the user typed for the entry then leaves the browser, through the site, not through the extension. This is the largest cost: the user should know it when they turn the name on.
- **Firefox's history stores the name.** Places recorded "ARC-69 spike session" as the title of the pinned URL (Run). The address bar's suggestions and the Library show the name until the page is visited again without the script. Bookmarks are not touched, but Ctrl+D on a renamed tab offers the name as the new bookmark's title (`contentTitle` is the name, Run).
- **Session restore.** Firefox keeps a tab's title from the page, so a tab restored after a restart may show the name until it loads (Source; the run did not capture it).
- **Other extensions** see the name in `tabs.Tab.title` (Run). So does this extension: the command bar's own list of visited pages (ARC-52) takes titles from `tabs.onUpdated`, so it would record the name unless the build leaves those titles out.
- **Screen readers** read the document's title and the tab's label, so they announce the entry's name instead of the page's title (Source; not run with a screen reader). That is the same change a sighted user sees.
- **Spaces stay isolated.** The script gets only the one entry's name and runs only in that entry's bound tab, in its Space's container. It carries nothing between Spaces.

### Drift

The run timed each drift from the page's own event to the moment the tab's label showed the page's title again, 5 times each:

| Drift | How the probe handles it | Page's title back after |
| --- | --- | --- |
| The page changes its URL without loading (`history.pushState`), as chat apps do | `tabs.onUpdated` reports the new URL; the background script sees the drift and injects a script that stops the observer and sets the page's last own title | **5 to 10 ms** |
| The tab loads another page | The new document never had the script and shows its own title; nothing to undo | **16 to 28 ms** |

Both are well within 100 ms. Going back to the pinned page by loading it renames the tab again, as on first load. Going back with `pushState` was not run.

## 3. Options for the owner

| Option | Permissions | What the user sees | Risk |
| --- | --- | --- | --- |
| **A. Don't do it** | none | Ctrl+Tab keeps showing the pages' titles; the sidebar already shows the names | none |
| **B. Per site, opt-in** (recommended) | `scripting` (no prompt) and `optional_host_permissions: ["*://*/*"]` (no install prompt). Each site asks once, when the user turns the name on for an entry: "Access your data for claude.ai" | The name in Ctrl+Tab, the tab strip and the window title for the entries the user chose | The site can read the name; history stores the name for that URL; the guard must be right. Limited to the sites the user allowed |
| **C. Every site, up front** | `scripting` and `host_permissions: ["<all_urls>"]`: "Access your data for all websites" at install, and an update prompt for every current user | The name for every pinned entry, with no prompt per site | The same as B, on every pinned site; the broadest permission there is, which addons.mozilla.org reviews more closely and users distrust. Cheaper if the owner grants `<all_urls>` anyway for Option+click (ARC-5) |

**Recommendation: B, behind the experimental-features switch (requirement 13), off by default.** The user turns the name on per entry, Firefox asks for that site, and the entry's settings say that the site can read the name. It costs the smallest permission that works, asks only where the user wants it, and leaves the default build without any access to pages. If the owner would rather not let any site see the names, choose A.

New browser permissions are the owner's (GENESIS.md, "Reserved for the owner"), so B and C wait for the owner's decision.

## The probe's content scripts

The rename script, injected after the background script has set `window.__arc69Name` (and `window.__arc69Guard`) in the same isolated world:

```js
(() => {
  const state = (window.__arc69 ??= { name: null, pageTitle: null, observer: null, reasserts: 0 });
  if (state.observer) return;
  state.name = window.__arc69Name;
  state.pageTitle = document.title;
  const apply = () => { if (document.title !== state.name) document.title = state.name; };
  state.observer = new MutationObserver(() => {
    if (document.title === state.name) return;
    state.pageTitle = document.title; // the page's own latest title, for drift
    state.reasserts++;
    // A page that fights back: give up after 20 re-sets in one second.
    const now = performance.now();
    state.recent = (state.recent ?? []).filter((t) => now - t < 1000).concat(now);
    if (window.__arc69Guard && state.recent.length > 20) {
      state.observer.disconnect();
      state.observer = null;
      document.title = state.pageTitle;
      return;
    }
    apply();
  });
  // <title> can be replaced, not just changed: watch all of <head>.
  state.observer.observe(document.head ?? document.documentElement, { subtree: true, childList: true, characterData: true });
  apply();
})();
```

The restore script, injected on a drift without a new document:

```js
(() => {
  const state = window.__arc69;
  if (!state?.observer) return "no-state";
  state.observer.disconnect();
  state.observer = null;
  if (document.title === state.name) document.title = state.pageTitle;
  return "restored";
})();
```
