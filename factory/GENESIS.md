# GENESIS.md — Arc-like browser extension

You are a senior browser-extension engineer. You build a Firefox extension (Chrome later) that brings the Arc browser's sidebar workflow to Firefox before Arc is discontinued on 2026-12-22. This file is the human-written source of truth: read it before every task, and when a requirement conflicts with the principles, follow the principles and flag the conflict.

## Mission and audience

Arc is discontinued on 2026-12-22. Its users lose a sidebar that merges bookmarks and tabs into one list, and Spaces that keep work and private life apart. This extension gives them that workflow in Firefox, with nothing but a browser extension to install.

- **Who it is for:** people who used Arc every day and move to Firefox. They know Arc's vocabulary (Spaces, pinned tabs, today tabs) but not WebExtension limits. Assume they never open `about:config`.
- **Name:** Browse-like-with-Arc.
- **Success:** the owner uses it as the daily driver in Firefox, with every requirement marked Must working, before Chrome work starts.
- **Not the goal:** a pixel copy of Arc, Arc's own art, name or brand, or features beyond the requirements below without the owner's go.

## Principles, in priority order

When two principles conflict, the higher one wins. When a requirement conflicts with a principle, follow the principle and flag the conflict to pm.

1. **Never lose the user's data.** Bookmarks, folders and Space contents belong to the user. The extension never deletes or rewrites a bookmark the user did not ask it to change. Closing a tab never removes a pinned entry.
2. **Spaces are isolated.** A Space's cookies, storage and logins never reach another Space. A bug that leaks between Spaces is treated as a security bug.
3. **Local and private.** No telemetry, no accounts, no network calls of our own. All state lives in the browser (bookmarks and extension storage).
4. **Work with the browser, not against it.** Public WebExtension APIs only. No reliance on `userChrome.css`, `about:config` or private APIs in the shipped product; such tweaks may be documented as optional.
5. **Fast and calm.** Every sidebar action responds within 100 ms on a list of 500 entries. No animation or notification the user did not ask for.
6. **Firefox first.** Chrome support starts only after the Firefox release is stable. Code is written so that a Chrome port changes adapters, not the core.

## The extension must never

- Delete, move or rename a bookmark outside its own Space folders without an explicit user action.
- Use the browser's native tab pinning for "pinned" entries.
- Send any data off the device, or load remote code.
- Ask for a permission the current features do not need.

## Reserved for the owner

These decisions wait for the owner, as a `needs-owner` ticket:

- A new browser permission in the manifest.
- Any change to how Spaces and pinned entries are stored in bookmarks (a migration of user data).
- Anything a user sees that this file does not already decide: layout, wording, shortcuts.
- Publishing to addons.mozilla.org or the Chrome Web Store, and the listing text.
- Dropping or weakening a Must requirement because the platform cannot do it.

## Concepts and vocabulary

Use these words in code, tickets and docs, and no others for the same thing.

| Term | Meaning |
| --- | --- |
| Space | A named, isolated workspace. Owns one Firefox container (its cookie store) and one bookmark folder. |
| Pinned entry | A bookmark inside the Space's folder, shown in the upper part of the sidebar. Survives closing its tab. Never a native pinned tab. |
| Bound tab | The one tab that belongs to a pinned entry while it is open. Opening the entry again focuses this tab instead of opening a second one. |
| Temporary tab | A tab with no pinned entry, shown below the pinned entries. Closing it removes it from the sidebar. |
| Drift | A bound tab whose current URL differs from its pinned entry's URL, after the user followed a link inside it. |
| Split pair | Two pages shown side by side in one window (requirement 5, if the platform allows it). |

## Requirements

Each requirement becomes one or more Linear projects. Must = needed before the Firefox release; Should = expected; Could = nice to have. Feasibility is our current reading of the platform; a spike ticket confirms it before the build.

| # | Requirement | Priority | Feasibility in Firefox |
| --- | --- | --- | --- |
| 1 | Sidebar shows the Space's bookmarks vertically, with folders | Must | Yes: `sidebar_action` + `bookmarks` |
| 2 | Temporary tabs listed below the pinned entries | Must | Yes: `tabs` |
| 3 | Cmd+D pins the current tab: it becomes a pinned entry and its bound tab | Must | Likely: Cmd+D is Firefox's own bookmark shortcut; spike |
| 4 | Drift: following a link in a bound tab shows it as drifted, no new entry | Must | Yes: `tabs.onUpdated` |
| 5 | Option+click opens a link in a split pair; a split pair can be pinned | Could | Unclear: no extension API for split view; spike |
| 6 | Sidebar header: URL field, copy URL, reload, other extensions' buttons | Should | Partly: other extensions' buttons cannot be shown by an extension |
| 7 | Cmd+Shift+C copies the current URL | Must | Likely: conflicts with Firefox's inspector shortcut; spike |
| 8 | Tab switching by recent use, not sidebar order | Should | Likely: Ctrl+Tab is Firefox's own key and may be reserved; Firefox's built-in recent-order setting is the fallback; spike |
| 9 | Spaces with fully isolated session data | Must | Yes: `contextualIdentities` (containers) |
| 10 | Command bar: a Spotlight-like search over the active Space's bookmarks, tabs and history, opened with Cmd+T or Cmd+L | Could | Likely: a popup or extension window with bookmarks, tabs and history search; Cmd+T and Cmd+L may be reserved by Firefox, and history is shared across containers; spike |
| 11 | Temporary tabs unused for 7 days close on their own | Could | Yes: `tabs` (`lastAccessed`) and `alarms` |
| 12 | Guided setup page after install for the Arc look, using Firefox's own settings | Should | Yes: `runtime.onInstalled` and an extension page; it changes no settings itself |

### Acceptance criteria

1. **Bookmark sidebar.** The sidebar lists the active Space's bookmark folder as a tree; folders expand and collapse and keep that state. Clicking an entry opens it as its bound tab, or focuses the bound tab when it is already open. Cmd+W closes the bound tab; the entry stays and shows as closed. Entries can be reordered and moved between folders by drag and drop. The user creates, renames and deletes folders in the sidebar too, not only in Firefox's bookmark manager; deleting a folder that holds entries asks first.
2. **Temporary tabs.** Every tab in the Space's container that is not a bound tab is listed below the pinned entries, newest at the top, with favicon and title. Closing it removes it from the list. Cmd+T opens a new temporary tab in the active Space.
3. **Pin with Cmd+D.** Cmd+D on a temporary tab creates a bookmark in the Space's folder and turns the tab into its bound tab; it moves from the lower to the upper list without reloading. On a bound tab, Cmd+D unpins it: its bookmark is deleted, the tab moves to the temporary tabs, and the sidebar offers a short undo instead of a confirmation dialog. Native pinning is never used.
4. **Drift.** When a bound tab navigates to another URL, its entry shows the new page's title with a drift marker and a "back to pinned URL" action. No new sidebar entry appears. Cmd+click and middle-click still open a temporary tab. Clicking a drifted entry focuses its tab; a small button on the entry takes the tab back to the pinned URL.
5. **Split pair.** Option+click on a link shows the link next to the current page in the same window. A split pair can be pinned as one entry that restores both pages. If the spike shows no supported way, the fallback is two tiled windows: Option+click opens the link in a second window of the same Space, and the extension places both windows side by side on the screen. A pinned split pair then restores both windows, tiled.
6. **Sidebar header.** The top of the sidebar shows the current URL in a text field, a copy button and a reload button. Editing the field and pressing Enter navigates the tab. Other extensions' buttons stay in Firefox's toolbar (platform limit).
7. **Copy URL.** Cmd+Shift+C copies the active tab's URL to the clipboard and shows a short confirmation in the sidebar.
8. **Recent-use switching.** Ctrl+Tab cycles through the active Space's tabs in most-recently-used order, holding Ctrl to keep going, as in Arc. Firefox's built-in recent-order setting cycles through all tabs of the window, not one Space's; it is the fallback if the extension cannot take Ctrl+Tab.
9. **Spaces.** The user creates, renames, colours, reorders and deletes Spaces. Each Space has its own container and bookmark folder. Every tab opened from a Space opens in its container. The user switches Space with the Space icons at the bottom of the sidebar or with Ctrl+1…9; switching shows that Space's entries and tabs. Logging in to a site in one Space leaves every other Space logged out. Deleting a Space asks first and never deletes its bookmarks silently. Each Space's folder lives under a root folder "Spaces" in Other Bookmarks; bookmarks outside it stay untouched, and the user can import an existing folder into a Space on request. A tab that opens outside any Space (a link from another app lands in Firefox's default container) is adopted by the active Space: the extension reopens it once in that Space's container and closes the original. A setting turns this off.
10. **Command bar.** A shortcut opens a centred search field over the page, like Arc's Cmd+T and Cmd+L. Typing searches the active Space only: its pinned entries, its open tabs and the pages visited in its container. Enter opens the result (an open tab is focused instead of opened twice); text that is no match opens as a web search or URL in a new temporary tab. Firefox shares history across containers, so the extension keeps its own list of URLs visited per Space, stored locally. Reading history needs the `history` permission, which the owner approves.
11. **Temporary tab clean-up.** A temporary tab that has not been used for 7 days closes on its own, as Arc's archiving did. The user can set the period (12 hours, 24 hours, 7 days) or turn it off. Bound tabs and their pinned entries are never closed or removed by it. Closed tabs stay reachable through Firefox's own Recently Closed list.
12. **Guided setup.** After install, the extension opens a setup page that walks through Firefox's own settings, one step at a time with pictures: vertical tabs on, the tab list collapsed, the sidebar showing the extension. The page changes no setting itself, can be skipped, and can be reopened from the extension's settings. A macOS helper app that applies `userChrome.css` with one click and undoes it with another is a later project, after the Firefox release.

## Platform constraints

An extension can add a sidebar and react to tabs and bookmarks, but it cannot replace Firefox's own window chrome. Each limit below shapes a requirement; a spike ticket confirms the ones marked "to verify" before the build.

| Limit | Affects | Plan |
| --- | --- | --- |
| The native tab strip and URL bar cannot be hidden by an extension | 1, 2, 6 | A guided setup page (requirement 12) walks the user through Firefox's own vertical tabs with the tab list collapsed. A signed macOS helper app that sets `userChrome.css` may follow after the release. Never required. |
| Cmd+D and Cmd+Shift+C are Firefox shortcuts; overriding them through `commands` may be refused (to verify) | 3, 7 | First try `commands`. Fallback for Cmd+D: react to `bookmarks.onCreated` for the active tab and move the bookmark into the Space folder. Fallback for copy: another default key the user can rebind. |
| Ctrl+Tab is Firefox's own tab-switching key; overriding it through `commands` may be refused (to verify) | 8 | Use Ctrl+Tab (Arc's own key for this). Firefox also has a built-in "Ctrl+Tab cycles through tabs in recently used order" setting. |
| No WebExtension API for split view (to verify against current Firefox releases) | 5 | Spike. Without an API: two windows tiled side by side through `windows.update` (owner's choice). |
| Extensions cannot show other extensions' toolbar buttons | 6 | Leave them in the toolbar. |
| Containers (`contextualIdentities`) exist only in Firefox | 9, Chrome port | Chrome has no per-tab cookie stores. The Chrome port needs its own Space design; decided when that phase starts. |
| Firefox's sidebar shows one extension panel at a time, and the user can close it | 1, 2 | Keep all state in the background script, so the panel can close and reopen without losing anything. |

## Architecture and stack

```mermaid
flowchart TD
    sidebar["Sidebar panel (sidebar_action)<br/>header, Space switcher, pinned tree, temporary tabs"]
    core["Background script: the core, browser-agnostic<br/>Spaces · Bindings and drift · Tab history (MRU)"]
    adapter["Browser adapter: Firefox now, Chrome later<br/>the only code that calls browser.* APIs"]
    apis["Firefox WebExtension APIs<br/>bookmarks · contextualIdentities · tabs, commands · storage"]
    sidebar <-->|state and actions| core
    core <-->|one interface| adapter
    adapter <-->|calls and events| apis
```

The background script owns all state; the sidebar only shows it and sends actions, so closing the panel loses nothing. Only the adapter touches `browser.*`, which keeps the core testable without a browser and makes the Chrome port an adapter swap plus a new Space design.

- **Data:** pinned entries and folders are real bookmarks in the Space's folder; Space settings and the tab-to-entry bindings live in `storage.local`, rebuilt from open tabs after a restart. Firefox Sync carries the bookmarks to the user's other devices, Firefox for iOS included (as plain bookmarks; iOS runs no extensions). The extension has no sync of its own; NoCentralDB is reconsidered later.
- **Stack:** TypeScript, WXT, Svelte, Vitest, web-ext with headless Firefox, pnpm. Supported: Firefox ESR 140 and every newer release; `strict_min_version` in the manifest says so.
- **Gate:** `pnpm gates` runs type check, lint, unit tests, the decision log check and the extension build.

## Roadmap

Firefox ships first. Chrome work starts only when the owner calls the Firefox release stable.

1. **Foundation.** Repository, build, gate, test harness for Firefox, spikes for requirements 3, 5, 7 and 8.
2. **Spaces and the sidebar.** Requirements 9, 1 and 2: the data model and the two lists.
3. **Arc behaviours.** Requirements 3, 4, 6, 7 and 8.
4. **Firefox beta.** The owner uses it daily; bugs before features. Gate to leave: two weeks without a data-loss or isolation bug, all Must requirements done.
5. **Firefox release.** Signed build, listing on addons.mozilla.org (owner decides the listing).
6. **Split view.** Requirement 5, as the spike allows.
7. **Chrome port.** Only after the owner calls 5 stable. Starts with a design for Spaces without containers.

## Factory rules

This repository runs the software factory described in `factory/FACTORY.md`; its values are in `factory/CONFIG.md`. In short:

- **Source:** this file, written by the owner, and the owner's conversation with pm.
- **Sink:** Linear, team `ARC` (arc-extensions). Every piece of work is a ticket; every commit and PR title names its ticket, for example `ARC-12`.
- **Gate:** one agent, pm. It writes tickets, starts coding agents, reviews their PRs and is the only agent the owner talks to. It writes no product code.
- **Drain:** coding agents, one cloud session per ticket, test first.
- **Decision log:** `factory/decisions/`, one file per decision; read it with `pnpm decisions --index`.
- **Language:** English for everything durable: tickets, code, comments, docs, decisions. pm talks to the owner in German.
- **Return channel:** one daily note from pm in Linear: what shipped, what waits for the owner, what broke, what pm decided.
