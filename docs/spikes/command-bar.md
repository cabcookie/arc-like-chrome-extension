# Spike: how to show the command bar over the page and search one Space's history (ARC-6)

Requirement 10 (Could): a shortcut opens a centred search field over the page. It searches the active Space only: pinned entries, open tabs and pages visited in the Space's container. Which key opens it is the shortcut spike's question. This spike answers which surface shows it and where its data comes from.

**Recommendation:** show the command bar as an **overlay in the page**. On the keyboard command, the extension injects an iframe with its own bar page into the active tab, inside a closed shadow root. It uses `activeTab` and `scripting`, which need no host permission and add no install warning. It is painted in about 40 ms. Where Firefox does not let a script in (its own pages such as the new tab page, the PDF viewer, addons.mozilla.org), or where the URL bar holds the keyboard, the same bar page opens as the **toolbar button's popup** instead. Keep the per-Space list of visited pages from `tabs.onUpdated`, keyed by the tab's `cookieStoreId`; it needs `tabs`, not `history`. A linear search over 500 entries plus 5,000 visited pages takes under 1 ms per keystroke in the background script.

Evidence comes from three sources, named at each answer:

- **Run:** `spikes/command-bar/run.mjs` against Firefox 161.0 (build 20261118180411) under Xvfb with the openbox window manager. The run sends real key presses through the X server. Results are in `spikes/command-bar/results/`: `linux-xvfb.json` with the screenshots, and `no-tabs-history-permission.json` from a run without `tabs` and `history`. Times are on a virtual display with software rendering; they are for comparing the surfaces, not a promise for real hardware.
- **Source:** the files inside Firefox 161's `omni.ja` (WebExtension schemas, parent-process code, permission strings).
- **Not run:** Firefox ESR 140, macOS and Windows, and Linux on Wayland.

## 1. Which surface can show a centred field over the page, and how fast?

Each surface loaded the same bar page (`bar.html`, a 640 px field and a result list). The time runs from the call that opens it until the page has painted twice with its field focused. Each surface was opened 10 times; the last screen of each is in `results/linux-xvfb-<surface>.png`.

| Surface | Over the page, centred? | Opens in (median / p95 / max) | Permission it needs | Works on every page? |
| --- | --- | --- | --- | --- |
| **Overlay in the page**: iframe of `bar.html` in a closed shadow root, injected with `scripting.executeScript` on the command | Yes, exactly where the page is, dimming it | **38 / 45 / 45 ms** (first, timed from the key press's command event: 47 ms) | `activeTab`, `scripting` | No: refused on Firefox's own pages and the PDF viewer; cannot take the keyboard from the URL bar (below) |
| **Toolbar button's popup** (`action.openPopup()`) | No: hangs under the toolbar button, at most 800×600 | **27 / 41 / 41 ms** | none | Yes |
| **Extension window** (`windows.create({ type: "popup" })`, placed over the browser window) | Looks centred, but is a separate OS window with its own title bar ("Extension: (…) - Command bar — Mozilla Firefox") | **220 / 256 / 256 ms** | none | Yes, but on Wayland Firefox cannot place it (ARC-5) |
| **Sidebar** (`sidebarAction.open()`) | No: beside the page, and it is where the Space list already lives | not opened: `sidebarAction.open may only be called from a user input handler` | none | n/a |

Only the overlay looks like Arc's command bar. The toolbar popup is fast and works everywhere, but it is pinned to the button in the top right corner. The extension window misses the 100 ms of principle 5 by more than twice and looks like a dialog of its own.

What the run showed about the overlay:

- **No host permission needed.** Before any command, `scripting.executeScript` on the active tab fails with `Missing host permission for the tab` (`overlay-without-command`). After the shortcut, the same call succeeds, and keeps succeeding on that tab (`overlay-repeat`, 10 out of 10). Firefox grants `activeTab` on the command: `ext-commands.js` calls `tabManager.addActiveTabPermission(nativeTab)` before it fires `commands.onCommand` (source).
- **The page cannot read what the user types, if the field is in an iframe.** The test page logs every `keydown` it sees. With the page focused, typing "secret" reached the bar (`barReceivedQueries`: "s" … "secret") and the page saw no key (`typed-into-overlay`). The same field placed directly in the page's DOM, even in a closed shadow root, gave the page every key: `["s","e","c","r","e","t"]` (`typed-into-overlay-shadow`). The bar must stay an extension page inside an iframe. The page can still see the host element and could cover or remove it; it cannot read the field.
- **A strict page CSP does not block it.** A page served with `default-src 'self'; frame-src 'none'; child-src 'none'` still showed the iframe overlay, in 39 ms (`restricted-pages` → `/strict-csp`).
- **Where it is refused** (`restricted-pages`): `about:newtab`, reached with Firefox's own Ctrl+T, and the PDF viewer both answer `Missing host permission for the tab`. `about:blank` works. From source, scripts are also refused on the domains in `extensions.webextensions.restrictedDomains` (addons.mozilla.org, accounts.firefox.com, support.mozilla.org and others, `greprefs.js`), on every `about:` page Firefox owns, and in reader view and view source.
- **It cannot take the keyboard from the URL bar.** When the focus is in Firefox's URL bar, the overlay appears but the keys go on into the URL bar: the bar received nothing (`typed-into-overlay-urlbar-focused`, screenshot `linux-xvfb-overlay-urlbar-focused.png`). Calling `window.focus()` in the page before `frame.focus()` does not help either (`typed-into-overlay-urlbar-focused-window-focus`).
- **The bar page can tell, as long as the page does not call `window.focus()`.** With `frame.focus()` alone, the bar page's `document.hasFocus()` is `false` when the URL bar kept the keyboard and `true` when the page had it (`barSaysFocused` in the three `typed-into-overlay*` results). After `window.focus()` it says `true` although the keys still go to the URL bar. So the overlay calls only `frame.focus()`, and a `false` is the signal to fall back to the toolbar popup. That fallback flow (overlay → check focus → popup) was not run end to end.
- **Messages between the bar and the background script are cheap.** Ten searches typed into the bar, sent to the background script and answered with the top 8 results, took a median of 2 ms and at most 4 ms per round trip, in the overlay and in the window alike (`round-trips-overlay`, `round-trips-window`).

What the run showed about the toolbar popup:

- `action.openPopup()` worked from the background script without a user gesture, because Firefox 161 sets `extensions.openPopupWithoutUserGesture.enabled` to `true` (`greprefs.js`, source). Whether ESR 140 does too is not verified. A shortcut bound to `_execute_action` opens the popup in any version: Firefox calls the action itself (`ExtensionShortcuts.sys.mjs`, `buildKey`, source).
- `openPopup()` needs the browser window to be active. Without a window manager it failed with `Cannot show popup for an inactive window, only for the currently focused window.`
- It works on the new tab page and on every other page, since nothing is injected.
- In Manifest V3, the button sits in the Extensions menu unless the manifest sets `default_area`. The popup then hangs under the puzzle icon. The spike set `"default_area": "navbar"`.

## 2. Which surface needs a content script, and which permission?

Only the overlay puts anything into the page. It has two ways in:

| Way in | Manifest | Warning Firefox shows at install |
| --- | --- | --- |
| **Inject on the command** (recommended) | `"permissions": ["activeTab", "scripting"]` | **None.** Both are `OptionalPermissionNoPrompt` (`schemas/tabs.json`, `schemas/scripting.json`), and Firefox lists such permissions as asking no prompt (`Extension.sys.mjs`, `NO_PROMPT_PERMISSIONS`). |
| Content script declared on every page, waiting for the key | `"host_permissions": ["<all_urls>"]` and `content_scripts` | **"Access your data for all websites"** (`webext-perms-host-description-all-urls`, `extensions.ftl`). In Manifest V3 the user can withhold it per site. |

Injecting on the command is enough. It needs no host permission, works on any page where scripts may run, and leaves no script in pages until the user asks for the bar. If the owner grants `<all_urls>` for Option+click (ARC-5), the overlay could ride on that content script instead, but it does not need it.

The other surfaces put nothing into a page. The toolbar popup needs the `action` key in the manifest, which is no permission. The extension window and the sidebar need nothing new.

Whichever surface is chosen, the bar page needs the open tabs' URLs and titles, which come with `tabs` ("Access browser tabs", `webext-perms-description-tabs`). Requirement 2 needs `tabs` anyway. For the overlay, `bar.html` and its scripts must be listed in `web_accessible_resources`, which is no permission. Firefox gives each install a random `moz-extension://` UUID, so a page cannot guess the URL to probe for the extension.

## 3. One Space's history: our own list, and what `history` adds

**`tabs.onUpdated` gives every visit with its container, as long as the extension has `tabs`.** The run opened tabs in two new containers ("Space A", "Space B") and in the default container and logged every event (`visits-per-container`):

| Container | URLs reported by `tabs.onUpdated` in `changeInfo.url` |
| --- | --- |
| Space A (`firefox-container-6`) | `about:newtab` (the new tab, before the spike navigates it) → `/visit/a1?next=/visit/a2` → `/visit/a2` (a script navigation, like a link) → `/visit/a2-spa` (`history.pushState`) → `/visit/a2-spa#part` (hash change) |
| Space B (`firefox-container-7`) | `about:newtab` → `/visit/b1` |
| default (`firefox-default`) | `/visit/d-redirected` only: the server's 302 from `/redirect` is not reported, just where it landed |

Every event carries `tab.cookieStoreId`, so the background script knows the Space of each visit. The title arrives in later events of its own (`change.title`, 9 of 34 events), so the record keeps the URL first and fills in the title when it comes. The build keeps only `http` and `https` URLs, and skips tabs with `incognito: true`.

**Without `tabs`, the same events carry no URL and no title.** In `no-tabs-history-permission.json` all 21 events came with `status` only, `tab.url` and `tab.title` unset (`visits-events-without-url`: `withUrl: 0`, `withTitle: 0`, `tabUrlVisible: 0`). `activeTab` grants the URL of the one active tab only, after a command.

**What the `history` permission adds** (warning "Access browsing history", `webext-perms-description-history`):

- `history.search` returned the visits of Space A, Space B and the default container in one list (`history-search`). Its items carry `id`, `lastVisitTime`, `title`, `url` and `visitCount`, and `history.onVisited` adds `typedCount`. None carries a container or a tab. `history.getVisits` returns `id`, `referringVisitId`, `transition`, `visitId` and `visitTime` (`history-getVisits-b1`). Firefox's history cannot be split by Space.
- So `history` adds only what `tabs.onUpdated` cannot see: visits from before the extension was installed or while it was not running, and Firefox's visit counts. None of it can be given to one Space, and searching it in a Space would show pages visited in other Spaces, against principle 2.
- Without the permission, `browser.history` is `undefined` (`history-api`).

The recommendation is to keep our own list and not ask for `history`. GENESIS.md's acceptance criterion 10 names `history` for the owner to approve; with this result it is not needed for the command bar.

## 4. Search speed: 500 entries and 5,000 visited URLs in the background script

`search.js` scans a prepared index linearly. Each query token must occur in the title or URL; matches at a word start and in the title score higher. Open tabs rank before pinned entries, which rank before visited pages, and frequent visits break ties. The top 8 are kept in a small sorted array. The data is generated and fixed (`data.js`): 500 pinned entries, 50 open tabs, and 5,000 or 50,000 visited URLs. Six phrases were typed one character at a time, five times over: 270 queries per size. Each query was run 20 times and the time divided, because `performance.now()` in an extension counts in whole milliseconds.

| Data | Per keystroke (median / p95 / max) | Building the index | Visited list as JSON | `storage.local` write / read |
| --- | --- | --- | --- | --- |
| 500 + 50 + **5,000** | **0.4 / 0.6 / 0.85 ms** | 1 ms | 820 KB | 63 / 19 ms |
| 500 + 50 + 50,000 | 4.05 / 5.6 / 7.1 ms | 21 ms | 8.2 MB | 472 / 176 ms |

(`benchmark-5000`, `benchmark-50000`.) Add the 2 to 4 ms round trip between the bar and the background script from question 1: a keystroke is answered in well under 10 ms. No search library and no worker are needed at this size; ten times the data still answers in about 4 ms, at most 7.1 ms. A cap per Space, for example the 5,000 most recently visited URLs, keeps the stored list under 1 MB per Space and its load at start-up near 20 ms.

## Recommendation

Build requirement 10 as **an overlay in the page, with the toolbar popup as its fallback**:

1. The command bar's shortcut is a `commands` entry. Its handler injects a small script with `scripting.executeScript` into the active tab, thanks to `activeTab`. The script adds a closed shadow root with an iframe of the extension's bar page, centred over the page.
2. The bar page is an extension page. It sends each keystroke to the background script and shows the results. The search runs in the core, over the Space's pinned entries, its open tabs and its visited list, as a plain scan.
3. When the injection is refused, or the bar page reports that it did not get the focus, the extension removes the overlay and opens the same bar page with `action.openPopup()`. The overlay focuses its iframe with `frame.focus()` only, never `window.focus()`, so that report stays true.
4. The core keeps a visited list per Space in `storage.local`, fed by the adapter from `tabs.onUpdated` (`http`/`https` URLs, the tab's `cookieStoreId`, not incognito), capped per Space.

Not recommended: the extension window, which takes over 200 ms and is a separate OS window (and cannot be placed on Wayland); the sidebar, which is not over the page; and the `history` permission, which cannot tell the Spaces apart.

Permissions this needs, for the owner to decide (GENESIS.md reserves new permissions for the owner):

- `activeTab` and `scripting`: no install warning.
- `tabs`: "Access browser tabs". Requirement 2 needs it too.
- Not needed: `<all_urls>` and `history`.

Not verified here, to check in the build: ESR 140, macOS and Windows; and the fallback flow from the overlay to the popup, end to end.
