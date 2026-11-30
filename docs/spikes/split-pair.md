# Spike: split pair in one window, or two tiled windows (ARC-5)

Requirement 5 (Could): Option+click on a link shows it next to the current page; a split pair can be pinned. GENESIS.md names the fallback: two windows of the same Space, tiled side by side through `windows.update`.

**Recommendation:** build requirement 5 as two tiled windows, the fallback GENESIS.md names. Firefox now has a split view of its own, but an extension can only read it, not open it. Catch Option+click with a content script. That needs the host permission `<all_urls>` and the API permission `cookies`, both new, both the owner's call. Treat Linux on Wayland as "opens the second window, cannot place it".

Evidence comes from three sources, named at each answer:

- **Run:** `spikes/split-pair/run.mjs` against Firefox 161.0 (build 20261118180411) under Xvfb, results in `spikes/split-pair/results/`.
- **Source:** the files shipped inside Firefox 161's `browser/omni.ja` (the WebExtension schemas and the parent-process code).
- **Web:** search results only. This session's network does not reach `developer.mozilla.org`, `bugzilla.mozilla.org`, `blog.mozilla.org`, `support.mozilla.org` or `archive.mozilla.org`, so those pages were not read in full and ESR 140 could not be run.

## 1. Does Firefox have a split view, and can an extension open or control it?

**Firefox has one; an extension can see it but not open, change or close it.**

- Firefox 161 ships Split View on by default: `pref("browser.tabs.splitView.enabled", true)` in `defaults/preferences/firefox.js`, with its UI in `chrome/browser/content/browser/tabbrowser/tabsplitview.mjs` (source). Mozilla's blog says it reached all users with Firefox 149, from 24 March 2026 ([blog](https://blog.mozilla.org/en/firefox/split-view/), web).
- The WebExtension surface is read-only. `schemas/tabs.json` adds `tabs.Tab.splitViewId`, the constant `tabs.SPLIT_VIEW_ID_NONE`, a `splitViewId` filter on `tabs.query`, and `splitViewId` in `tabs.onUpdated` (source; the scope matches [bug 1993037](https://bugzilla.mozilla.org/show_bug.cgi?id=1993037), web). There is no `splitView` namespace and no function to create a split view.
- The run confirms it:

  | Call | Result in Firefox 161 |
  | --- | --- |
  | `Object.keys(browser.tabs)` matching `/split/i` | only `SPLIT_VIEW_ID_NONE` |
  | Namespaces matching `/split/i` | none |
  | `tabs.query` → `tab.splitViewId` | `-1` (not in a split view) |
  | `tabs.create({ splitViewId: 1 })` | `Type error … Unexpected property "splitViewId" for tabs.create` |
  | `tabs.update(id, { splitViewId: 1 })` | `Type error … Unexpected property "splitViewId" for tabs.update` |
  | `tabs.query({ splitViewId: -1 })` | accepted |
  | `tabs.onUpdated` with `properties: ["splitViewId"]` | accepted |

- Side effects to know: `tabs.move` moves a split view as one unit and may unsplit it, and `tabs.group`/`tabs.ungroup` take a split view's tabs along (`parent/ext-tabs.js`, lines 1150–1195, source; [Firefox 151 notes](https://developer.mozilla.org/en-US/docs/Mozilla/Firefox/Releases/151), web). Code that moves tabs of a Space must expect this.
- **ESR 140** predates the split view: the tabbrowser split view API landed in the 144 cycle ([bug 1984652](https://bugzilla.mozilla.org/show_bug.cgi?id=1984652), web) and the feature shipped in 149. Not run here.

So the extension cannot put a link next to the current page in one window. It can show a pair the user made with Firefox's own split view (by reading `splitViewId`), which is outside this ticket.

## 2. Can an extension catch Option+click on a link, and what does it need?

**Yes, with a content script; it needs a host permission for every site.**

- A content script listening for `click` in the capture phase sees the trusted event with `altKey: true`, calls `preventDefault()`, and the page stays where it was. Run: `alt-click.message.isTrusted` is `true`, `page-after-intercepted-alt-click` is the original page, and the server never served the link before the extension opened it in the second window.
- Firefox's own Alt+click does not get in the way. `BrowserUtils.whereToOpenLink` returns `"save"` only when `browser.altClickSave` is true, and its default is `false` (source: `modules/BrowserUtils.sys.mjs` line 746, `firefox.js`). Otherwise the click is a modified click that neither Firefox nor the page follows: run, `page-after-control-alt-click` stayed on the page and no request for the link reached the server, while a plain click on the same link did navigate (`page-after-control-plain-click`). A user who set `browser.altClickSave` would get a download prompt too, but `ClickHandlerChild` returns early on `event.defaultPrevented`, so the content script's `preventDefault()` stops that as well (source: `actors/ClickHandlerChild.sys.mjs`).
- Option is Alt on macOS; WebDriver sends it with the same key code. Not run on macOS.
- **Permissions it needs:**
  - **`<all_urls>` host permission** for the content script, since Option+click must work on any page. In Manifest V3 the user can withhold it per site; the feature then works only where granted.
  - **`cookies`**, to open the second window in the Space's container: `windows.create({ cookieStoreId })` without it fails with `No permission for cookieStoreId: firefox-container-6` (run, `results/no-cookies-permission.json`). The Spaces work (requirement 9) will likely need `cookies` anyway.
  - `tabs` and `contextualIdentities`, which requirements 1, 2 and 9 need already.

  Page content scripts on every site also widen what a bug in the extension can touch; the content script should do nothing but forward the link's URL.

## 3. Can two windows be tiled, and can a pinned split pair be restored?

**On Windows, macOS and Linux X11, yes with care; on Linux Wayland, no positioning at all.**

Run (Xvfb 1920×1080, no window manager), all exact:

| Step | Asked | Got |
| --- | --- | --- |
| `windows.create` × 2 with left/top/width/height | 0,0 960×1080 and 960,0 960×1080 | the same, `state: "normal"` |
| Option+click flow: `windows.update` the current window to the left half, `windows.create` the link on the right half, same container | left and right halves | the same, both in the sender tab's `cookieStoreId` |
| Restore a pinned pair: two `windows.create` from stored URL and geometry | `/left` at 0,0 and `/right` at 960,0 | the same URLs and geometry |
| `windows.create({ cookieStoreId })` in a new container | `firefox-container-6` | `firefox-container-6` |
| `windows.update({ state: "maximized" })` | | no answer within 5 s |

The last row is a limit of the test setup: without a window manager nothing confirms the maximize, and the promise does not settle. The real build must not wait on a state change without a timeout.

What the run cannot show, and the build must handle:

- **Usable area, not screen size.** Tile within `screen.availLeft/availTop/availWidth/availHeight`, which exclude the macOS menu bar and Dock and the Windows taskbar. Read it from the page that was clicked (the content script sends `window.screen` with the link), not from the background script, so the pair lands on the monitor the user is looking at.
- **State first, then geometry.** A maximized, minimized or full-screen window ignores or fights a new size. Set `state: "normal"` first, then the geometry, each with a timeout. A macOS full-screen window lives in its own Space and cannot be tiled at all.
- **Window borders.** Windows 10 and 11 draw invisible resize borders, so exact halves can show a small gap or overlap; accept a few pixels. Firefox clamps a requested position to the screen's available area ([bug 2062193](https://bugzilla.mozilla.org/show_bug.cgi?id=2062193), web), so a stored geometry from a larger monitor still lands on screen.
- **Linux Wayland.** The Wayland protocol does not let a client place its top-level windows, and Firefox ignores `left`/`top` there ([bug 1857571](https://bugzilla.mozilla.org/show_bug.cgi?id=1857571), [bug 1870955](https://bugzilla.mozilla.org/show_bug.cgi?id=1870955), web). Width and height still apply; the compositor decides where. The second window opens, sized to half the screen, but is not placed.
- **macOS window tiling.** macOS 15 can tile windows itself; the extension's `windows.update` competes with nothing, but the user's own tiling may move the windows later. The pair is then simply two windows again.

**Restoring a pinned split pair works as two `windows.create` calls** from stored URLs and geometry (run). How the pair is stored is a data model question: a pinned entry is a bookmark, and one bookmark holds one URL. A pair needs either a small folder with two bookmarks marked as a pair, or a record in `storage.local` that points at two bookmarks. GENESIS.md reserves changes to how pinned entries are stored for the owner, so that choice waits for a `needs-owner` ticket before the build.

## Recommendation

Build requirement 5 as **two tiled windows**, as GENESIS.md's fallback says:

1. A content script on all pages catches Option+click on a link, cancels it, and sends the URL and the page's `screen` area to the background script.
2. The core asks the adapter to set the current window to `normal` and the left half, and to create a window on the right half with the link, in the same container (`cookieStoreId` of the clicked tab).
3. Pinning a split pair stores both URLs and the geometry; opening it again creates both windows tiled.
4. Read `splitViewId` later, so a split the user made with Firefox's own Split View shows as a pair in the sidebar. If Firefox adds a call to create a split view, switch the adapter to it; the core does not change.

Before the build, the owner decides:

- the host permission `<all_urls>` and the API permission `cookies`;
- how a pinned split pair is stored in bookmarks.
