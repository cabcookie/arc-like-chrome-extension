# Spike: which Firefox shortcuts can the extension take

Ticket: ARC-4. Covers requirements 1 (Cmd+W), 2 and 10 (Cmd+T, Cmd+L), 3 (Cmd+D), 7 (Cmd+Shift+C), 8 (Ctrl+Tab) and 9 (Ctrl+1…9).

"Cmd" means the platform's primary key: Command on macOS, Ctrl on Windows and Linux. In a manifest that is `Ctrl`; Firefox maps `Ctrl` to Command on macOS and uses `MacCtrl` for the real Control key there.

## Summary

**An extension cannot override a key that Firefox itself uses.** Firefox accepts such a key in the manifest and in `commands.update()`, lists it in `commands.getAll()`, and then never fires the command, because Firefox's own handler runs first. The about:addons "Manage Extension Shortcuts" view refuses these keys outright. MDN says the same: "If a key combination is already used by the browser … you can't override it. You can define it, but your event handler will not be called" ([commands, key combinations](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/commands#key_combinations)).

| Key | Requirement | Firefox uses it for | `commands` can take it | User can bind it in about:addons | Fallback | Fallback works | Permission for the fallback |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Cmd+D | 3, pin (Must) | Bookmark this page | No, on every platform | No, "already used by Firefox" | Firefox saves the bookmark; `bookmarks.onCreated` moves it into the Space folder | Yes for pinning; unpinning by Cmd+D does not work (see below) | `bookmarks`, `tabs` |
| Cmd+Shift+C | 7, copy URL (Must) | Inspector (developer tools) | No, on every platform | No | Another default key the user can rebind | Yes: a key Firefox does not use fires (tested with Ctrl+Period) | none for the key; maybe `clipboardWrite` for the copy |
| Ctrl+Tab | 8, recent-use switching (Should) | Next tab (recent order if the user turns it on) | No: `Tab` is not an allowed key; the add-on with it does not install | No | Firefox's "Ctrl+Tab cycles through tabs in recently used order" setting | Yes; scoped to one Space only if other Spaces' tabs are hidden | none; `tabHide` to scope it to one Space |
| Cmd+T | 2 and 10 | New tab | No | No | Firefox opens the new tab; the Space adopts it (requirement 9) | Not tested here | `cookies` (to reopen in the Space's container) |
| Cmd+L | 10, command bar (Could) | Focus the address bar | No | No | Another key, which the owner picks | Yes for any free key | none |
| Cmd+W | 1, close the bound tab | Close tab | No | No | Not needed: Firefox closes the tab, `tabs.onRemoved` tells the sidebar | Yes | `tabs` |
| Ctrl+1…9 | 9, switch Space (Must) | Linux: nothing (Firefox uses Alt+1…9). Windows: select tab 1…9. macOS: Control+1…9 is free (Firefox uses Command+1…9) | Linux and macOS: yes. Windows: no | Linux and macOS: yes. Windows: no | Windows: another modifier, which the owner picks | Not tested on Windows | none |

Two of these weaken a Must requirement and go to the owner: **Cmd+D** (requirement 3) and **Cmd+Shift+C** (requirement 7). Ctrl+1…9 on Windows touches requirement 9, also a Must. See "What goes to the owner" at the end.

## How it was tested

The experiment is in `spikes/shortcuts/` (not part of the build). `node spikes/shortcuts/run.mjs [firefox]` starts Firefox headless with Marionette and presses each key through `nsITextInputProcessor`. That is the path a real key event takes from the widget through the browser window's key handlers. The script records which of Firefox's `<key>` or `<command>` elements ran and whether the extension's command fired. Each phase uses a fresh Firefox profile:

1. Firefox alone (baseline), and what about:addons' own checks say about each key.
2. The same keys with a probe extension (`spikes/shortcuts/extension/`) that registers every key through `commands` and tries `commands.update()`.
3. A page that cancels every Ctrl key event, as a content script would.
4. The Cmd+D fallback through `bookmarks.onCreated` (`spikes/shortcuts/fallback-extension/`).
5. Firefox's recent-order Ctrl+Tab, with and without a hidden tab.
6. The about:addons "Manage Extension Shortcuts" view, typed into.

Results: `spikes/shortcuts/results/linux-firefox-161.0.json` (Firefox 161.0, Linux, headless). This environment has only Linux and Firefox 161. For ESR 140, macOS and Windows the evidence is Firefox's source: every code path named below is the same in the `esr140` branch as in the 161 build tested. Links point to the `esr140` branch of [mozilla-firefox/firefox](https://github.com/mozilla-firefox/firefox/tree/esr140).

### Results on Linux, Firefox 161

With the probe extension installed, each key registered through `commands`:

| Key pressed | Handled by | Extension command fired |
| --- | --- | --- |
| Ctrl+D | `Browser:AddBookmarkAs` (Firefox) | no |
| Ctrl+T | `cmd_newNavigatorTabNoEvent` (Firefox) | no |
| Ctrl+L | `Browser:OpenLocation` (Firefox) | no |
| Ctrl+W | `cmd_close` (Firefox) | no |
| Ctrl+Shift+C | `key_inspector` in `#devtoolsKeyset` (Firefox) | no |
| Ctrl+Tab | tabbrowser's keydown listener (Firefox) | not registrable |
| Ctrl+1, Ctrl+9 | the extension's keyset | yes |
| Ctrl+Period (control) | the extension's keyset | yes |

The baseline without the extension shows the same Firefox handlers, so the extension changes nothing for keys Firefox uses.

## Why Firefox wins

- The extension's keys are a `<keyset>` appended to the end of the browser window when the extension starts ([ExtensionShortcuts.sys.mjs#L432](https://github.com/mozilla-firefox/firefox/blob/esr140/toolkit/components/extensions/ExtensionShortcuts.sys.mjs#L432)). Firefox's `mainKeyset` and the developer tools' `devtoolsKeyset` (inserted before `mainKeyset`, [DevToolsStartup.sys.mjs#L815](https://github.com/mozilla-firefox/firefox/blob/esr140/devtools/startup/DevToolsStartup.sys.mjs#L815)) are there earlier.
- Each keyset gets its own key listener, and the first handler that matches executes the command and consumes the event ([GlobalKeyListener.cpp](https://github.com/mozilla-firefox/firefox/blob/esr140/dom/events/GlobalKeyListener.cpp)). The test above shows the result: Firefox's handler runs and the extension's never does.
- The manifest and `commands.update()` check only the key's form (`ShortcutUtils.validate`, [ShortcutUtils.sys.mjs#L228](https://github.com/mozilla-firefox/firefox/blob/esr140/toolkit/modules/ShortcutUtils.sys.mjs#L228)), not whether Firefox uses it. That is why `Ctrl+D` is accepted and silently dead.
- about:addons refuses a key when `ShortcutUtils.getSystemActionForEvent` matches it (Ctrl+Tab, Ctrl+PageUp/Down, Ctrl+F4) or `ShortcutUtils.isSystem` finds a Firefox `<key>` with the same combination ([shortcuts.js#L396–L414](https://github.com/mozilla-firefox/firefox/blob/esr140/toolkit/mozapps/extensions/content/shortcuts.js#L396-L414); in 161 the same code is in `components/addon-shortcuts.mjs`). In the test, typing Ctrl+D, Ctrl+T, Ctrl+L, Ctrl+W and Ctrl+Shift+C gave "shortcuts-system". Ctrl+Tab was refused as not an allowed key. Ctrl+2 was accepted.
- macOS was not tested. The key handling above is the same code on every platform; on macOS the keyset holds the same `accel` keys (Command). Firefox's native menu bar on macOS only acts on a key the window's key handlers did not consume, so it cannot hand a key to the extension either.

## Per key

### Cmd+D: pin (requirement 3, Must)

1. **`commands`:** Firefox binds `accel+D` to "Bookmark this page" on every platform ([browser-sets.inc#L266](https://github.com/mozilla-firefox/firefox/blob/esr140/browser/base/content/browser-sets.inc#L266)). The extension may declare `Ctrl+D`; the command never fires (tested). Both do not fire: only Firefox's action runs.
2. **about:addons:** refused ("already used by Firefox").
3. **Fallback named in GENESIS.md, `bookmarks.onCreated`:** works for pinning, tested. Firefox's Cmd+D opens the "Add bookmark" panel. With the panel on (Firefox's default, `browser.bookmarks.editDialog.showForNewBookmarks`), the bookmark is saved only when the panel closes, in the folder the panel shows: the Bookmarks Toolbar by default ([browser-places.js#L402–L441](https://github.com/mozilla-firefox/firefox/blob/esr140/browser/base/content/browser-places.js#L402-L441), [#L188](https://github.com/mozilla-firefox/firefox/blob/esr140/browser/base/content/browser-places.js#L188)). The extension then sees `bookmarks.onCreated`, checks that the URL is the active tab's, and moves the bookmark into the Space folder. In the test the bookmark ended in the Space folder after the panel closed. Escape in the panel saves nothing, so nothing is pinned. Permissions: `bookmarks` (already needed for requirement 1) and `tabs` (to read the active tab's URL; already needed for requirement 2).

   What the fallback cannot do, against requirement 3's acceptance criteria:
   - **The panel shows.** The user sees Firefox's "Add bookmark" panel naming the Bookmarks Toolbar as the folder, though the bookmark lands in the Space folder. The user can turn the panel off with its own "Show editor when saving" box; then Firefox saves at once and the move follows.
   - **Unpin with Cmd+D does not work.** Cmd+D on a bound tab opens Firefox's "Edit bookmark" panel (tested); no bookmark is created, so the extension learns nothing. The panel's "Remove bookmark" button deletes it, which the extension sees as `bookmarks.onRemoved` and can treat as unpin, with the undo the requirement asks for.
   - **Every new bookmark of the active tab becomes a pin.** The star button and the Bookmarks menu save through the same path; `onCreated` cannot tell them from Cmd+D. A filter on "the active tab's URL, created moments ago" keeps out Sync and imports, but not the star button. Moving that bookmark out of the folder the user chose touches principle 1 and the rule "never move a bookmark outside its own Space folders without an explicit user action". Whether Cmd+D, star and menu all mean "pin" in this product is the owner's call.

   **Another way, not in GENESIS.md:** a content script can keep Cmd+D from Firefox inside web pages by cancelling the key event (Firefox's key has no `reserved="true"`). Tested: with the page cancelling Ctrl+D, Firefox's bookmark action did not run. This works only while a web page has focus: not on `about:` pages, addons.mozilla.org, or with focus in the address bar or the sidebar. It needs a content script on every page, so the host permission `<all_urls>`, which the owner approves.

### Cmd+Shift+C: copy URL (requirement 7, Must)

1. **`commands`:** the developer tools bind Cmd+Shift+C to the Inspector: `accel,shift+C` on Windows and Linux, and on macOS an extra `inspectorMac` key with `accel,shift+C` next to Cmd+Option+C ([DevToolsStartup.sys.mjs#L85](https://github.com/mozilla-firefox/firefox/blob/esr140/devtools/startup/DevToolsStartup.sys.mjs#L85), [#L193](https://github.com/mozilla-firefox/firefox/blob/esr140/devtools/startup/DevToolsStartup.sys.mjs#L193)). The extension's command never fires (tested).
2. **about:addons:** refused.
3. **Fallback named in GENESIS.md, another default key the user can rebind:** works. Any key Firefox does not use fires the extension's command (tested with Ctrl+Period), and the user can rebind it in about:addons. On Linux, Alt+Shift+C and Ctrl+Alt+C are not Firefox keys (checked with `ShortcutUtils.isSystem`); which key ships is the owner's choice. Writing to the clipboard from a command may need `clipboardWrite`; not tested here, the copy-URL ticket settles it.

   A content script can keep Cmd+Shift+C from the Inspector inside web pages (tested), with the same limits and the same `<all_urls>` permission as for Cmd+D.

### Ctrl+Tab: recent-use switching (requirement 8, Should)

1. **`commands`:** not possible. `Tab` is not an allowed key ([ShortcutUtils.sys.mjs#L232](https://github.com/mozilla-firefox/firefox/blob/esr140/toolkit/modules/ShortcutUtils.sys.mjs#L232)). A manifest naming `Ctrl+Tab` makes the whole add-on fail to install ("Extension is invalid", tested); `commands.update()` rejects `Ctrl+Tab`, `MacCtrl+Tab` and `Ctrl+Shift+Tab` (tested). Firefox handles Ctrl+Tab in tabbrowser's own keydown listener, ahead of any key element and even when a page cancels the event ([tabbrowser.js#L6858](https://github.com/mozilla-firefox/firefox/blob/esr140/browser/components/tabbrowser/content/tabbrowser.js#L6858); tested).
2. **about:addons:** refused.
3. **Fallback named in GENESIS.md, Firefox's recent-order setting** (Settings → General → "Ctrl+Tab cycles through tabs in recently used order", pref `browser.ctrlTab.sortByRecentlyUsed`, off by default): works, tested. With tabs used in the order 2, 3, 0, 1, one Ctrl+Tab went to tab 0 and two to tab 3, holding Ctrl, with Firefox's tab preview panel open while Ctrl was held. An extension cannot turn the setting on: `browserSettings` has no such setting, so the guided setup (requirement 12) asks the user to.

   **Scoped to one Space:** Firefox leaves hidden tabs out of its recent list ([browser-ctrlTab.js#L462](https://github.com/mozilla-firefox/firefox/blob/esr140/browser/components/tabbrowser/content/browser-ctrlTab.js#L462)). Tested: with tab 3 hidden, two Ctrl+Tab went to tab 2 instead of 3. So if the extension hides the tabs of other Spaces with `tabs.hide()`, Firefox's own Ctrl+Tab cycles through the active Space only, as Arc does. That needs the `tabHide` permission, which the owner approves; Firefox also shows the user a one-time notice that an extension hides tabs.
4. **Can the extension see that Ctrl is still held?** Not through `commands`. Tested with a stand-in key (Ctrl+Period pressed three times with Ctrl held): the command fired three times, and nothing reached the extension when Ctrl was released. A command carries no key state and there is no release event. A web page (and so a content script) does see the Ctrl keyup (tested), but only while a page has focus. An extension-built cycle on another key could therefore not reliably know when to stop. Firefox's own Ctrl+Tab does this already, which is another reason for the fallback.

### Cmd+T: new temporary tab, later the command bar (requirements 2 and 10)

1. **`commands`:** Firefox binds `accel+T` with `reserved="true"` ([browser-sets.inc#L123](https://github.com/mozilla-firefox/firefox/blob/esr140/browser/base/content/browser-sets.inc#L123)); the extension's command never fires (tested). Because the key is reserved, not even a page can cancel it (tested).
2. **about:addons:** refused.
3. **Fallback:** GENESIS.md names none. Firefox opens the new tab in the default container. Requirement 9 already says the active Space adopts such a tab (reopens it in its container and closes the original), which gives requirement 2's "Cmd+T opens a new temporary tab in the active Space" without the key. Creating a tab in a container needs the `cookies` permission (`tabs.create` with `cookieStoreId`). Not tested in this spike; it belongs to the Spaces work. For the command bar on Cmd+T, one untested option is to make the extension's new tab page the command bar (`chrome_url_overrides.newtab`, no permission); what the user sees there is the owner's call.

### Cmd+L: command bar (requirement 10, Could)

1. **`commands`:** Firefox binds `accel+L` to "focus the address bar" ([browser-sets.inc#L125](https://github.com/mozilla-firefox/firefox/blob/esr140/browser/base/content/browser-sets.inc#L125)); the extension's command never fires (tested). On Windows and Linux Alt+D does the same.
2. **about:addons:** refused.
3. **Fallback:** GENESIS.md names none. The command bar needs another key (the owner picks), or the new tab page above. A content script can keep Cmd+L from Firefox inside web pages (tested; the key is not reserved), with the limits and permission described for Cmd+D.

### Cmd+W: close the bound tab (requirement 1)

1. **`commands`:** Firefox binds `accel+W` with `reserved="true"` ([browser-sets.inc#L171](https://github.com/mozilla-firefox/firefox/blob/esr140/browser/base/content/browser-sets.inc#L171)); the extension's command never fires and a page cannot cancel it (tested).
2. **about:addons:** refused.
3. **Fallback:** not needed. Requirement 1 wants Cmd+W to close the bound tab and keep the entry, which is what Firefox does: it closes the tab, and the extension learns it from `tabs.onRemoved` and shows the entry as closed. Permission: `tabs`.

### Ctrl+1…9: switch Space (requirement 9, Must)

Firefox selects tab 1…9 with `alt` on Linux and `accel` elsewhere ([browser-sets.inc#L347–L362](https://github.com/mozilla-firefox/firefox/blob/esr140/browser/base/content/browser-sets.inc#L347-L362)).

1. **`commands`:**
   - Linux: Ctrl+1…9 are free; the extension's commands fired (tested with Ctrl+1 and Ctrl+9). Firefox binds the number-pad digit to the same command as well.
   - macOS: Control+1…9 (`MacCtrl+1` in the manifest) are free in Firefox, since Firefox uses Command+1…9. Not tested here (no macOS). macOS itself uses Control+1…9 for "Switch to Desktop n" when the user has turned those shortcuts on in System Settings → Keyboard → Keyboard Shortcuts → Mission Control; then macOS takes the key first.
   - Windows: Ctrl+1…9 are Firefox's select-tab keys, so the extension cannot take them (same mechanism as Cmd+D; not tested here, no Windows).
2. **about:addons:** Linux: Ctrl+1…9 are accepted (Ctrl+2 tested). macOS: Control+1…9 likewise. Windows: refused.
3. **Fallback on Windows:** another modifier with the digits; per the source above, Firefox's select-tab keys do not use Alt on Windows (not tested on Windows). The owner picks the key. A content script could also keep Ctrl+1…9 from Firefox inside web pages (the keys are not reserved).

## Other findings

- `commands.getAll()` reports a Firefox-owned key such as `Ctrl+D` as the command's shortcut, although it never fires. The sidebar and the settings must not show such a key as working.
- `commands.update()` accepts any well-formed key, including ones Firefox uses (tested with Ctrl+Shift+D). Only about:addons checks for conflicts. If the extension offers its own shortcut settings, it has to run that check itself.

## What goes to the owner

These need the owner, through pm:

1. **Requirement 3 (Must) is weakened.** Cmd+D can pin only through the bookmark Firefox saves: Firefox's bookmark panel shows first, the star button pins too, and unpinning works through the panel's "Remove bookmark" button instead of a second Cmd+D. The alternative, a content script that takes Cmd+D in web pages, needs the `<all_urls>` permission and still fails outside web pages.
2. **Requirement 7 (Must) is weakened.** Copy URL cannot ship on Cmd+Shift+C; the owner picks the default key (the user can rebind it).
3. **Requirement 9 (Must), Windows only.** Ctrl+1…9 is Firefox's; the owner picks another modifier for Windows.
4. **Requirement 8.** Space-scoped Ctrl+Tab needs the `tabHide` permission and the user to turn on Firefox's recent-order setting.
5. **Requirement 10.** The command bar cannot open on Cmd+T or Cmd+L; the owner picks a key, or the new tab page.
