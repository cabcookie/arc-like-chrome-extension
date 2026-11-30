# Sidebar proposal: layout, states and wording

GENESIS.md decides the sidebar's parts: a header with the address field, copy and reload; the Space's pinned entries as a tree; the temporary tabs below them; the Space icons at the bottom. It leaves the layout and the wording to the owner. This proposal shows both, so the owner can approve them before the sidebar is built.

ARC-22 drew the first five frames, and the owner approved them on 2026-11-30 (ARC-24, ARC-25). ARC-26 added the rest: the "Link copied" confirmation, the folder actions, and creating, renaming and recolouring a Space. The owner approved those frames, their words and choices 7 to 12 on 2026-11-30 (ARC-35). ARC-53 added frames 13 to 18, which the owner approved on 2026-11-30 (ARC-55): reordering Spaces, importing a bookmark folder into a Space, moving pinned tabs by keyboard, and the options page with the setting that turns the adoption of outside tabs off (requirement 9).

The mock-up is [`sidebar.html`](sidebar.html): static HTML and CSS, nothing to install. Open it in any browser. Each frame is the sidebar at Firefox's default sidebar width, 18em (288 px), except frame 18: the options page, at 664 px, the widest about:addons draws the add-on's card in which it shows the page. It follows the browser's light or dark theme, as the sidebar follows Firefox's theme.

The approved mock-up is the reference for the sidebar's UI ticket.

## The frames

| # | Frame | What it shows |
| --- | --- | --- |
| 1 | A Space in use | The header; the Space's name; pinned entries with an open tab, a closed tab and a drifted tab; a folder inside a folder, and a collapsed folder; the temporary tabs; the Space icons with the active Space |
| 2 | A fresh install | The first Space, "Personal" in blue, with nothing pinned and no tab open |
| 3 | Deleting a folder that holds pinned tabs | The confirmation over the sidebar |
| 4 | Deleting a Space | The confirmation over the sidebar, saying how many pinned tabs are deleted with the Space |
| 5 | Unpinning, with undo | The tab moved to the temporary tabs, and the bar that offers to undo it |
| 6 | Link copied | The copy button with a check, and "Link copied" under it |
| 7 | Folder actions | The folder menu on an empty folder: New folder, Rename folder, Delete folder |
| 8 | A new folder | A new folder inside another, with the field for its name |
| 9 | Renaming a folder | The same field, with the old name selected |
| 10 | Creating a Space | The New Space card: a name and the container colours |
| 11 | The Space menu | The menu on a Space's dot: Edit Space…, Delete Space… |
| 12 | Editing a Space | The Edit Space card: the same fields, filled in |
| 13 | Reordering Spaces | A Space's dot dragged, with the 2 px line where it lands |
| 14 | The Space menu, with moving and importing | Frame 11's menu with Import bookmark folder…, Move left (grey on the first Space) and Move right |
| 15 | Importing a bookmark folder | The card that lists the bookmark folders outside “Spaces”, with one chosen |
| 16 | Bookmarks imported | The copies at the end of the pinned tabs, and the bar that offers to undo the import |
| 17 | Moving a pinned tab by keyboard | A focused row moved with ⌥→ into the folder before it |
| 18 | The options page | The adoption setting, on, and the link to the setup guide |

## How the states look

- **Open pinned entry:** a small dot after the favicon, and the title in the text colour; on hover, a close button. Closing the tab keeps the entry.
- **Closed pinned entry:** no dot, and the title in grey. The favicon its tab last showed stays, at full strength; without one, the title's first letter. A click opens it. Decided by Carsten, 2026-11-30 (ARC-68).
- **The tab the user is looking at:** a highlighted row, in either list.
- **Drifted entry:** the new page's title in italics, an arrow after it, and a button that takes the tab back to the pinned page.
- **Folders:** a chevron and a folder icon; each level is indented. Collapsed folders show a chevron pointing right.
- **Temporary tabs:** below a thin line, under a "New tab" row, newest first; each has a close button on hover.
- **Space icons:** one dot per Space, in its container's colour; the active Space has a ring. Hovering a dot shows the Space's name. A plus at the end creates a Space.
- **Confirmations:** a card over the sidebar, not a browser dialog, with the destructive button in red on the right. A line that says what is lost for good is red too.
- **Unpin undo:** a dark bar above the Space icons for 5 seconds, with "Undo". It follows an unpin with Remove in Firefox's Edit bookmark panel, which a second ⌘D on a pinned tab opens (ARC-13).
- **Link copied:** the copy button's icon turns into a check, in the accent colour, and a small dark label "Link copied" shows under it; both go after 2 seconds. ⌥⇧C shows the same.
- **Menus:** the sidebar's own, a small card under the pointer, with destructive items in red below a line. A right-click opens them; on a folder, a ⋯ button that shows on hover opens the same menu.
- **Naming a folder:** a text field in the folder's row, with an accent ring. Enter keeps the name; Esc cancels, and so does an empty name for a new folder.
- **Creating and editing a Space:** a card over the sidebar, like the confirmations, with a name field and a row of colour dots; the chosen dot has a ring. The main button is in the accent colour.
- **Reordering Spaces:** the dragged dot fades, and a 2 px line in the accent colour stands between the two dots where it would land, the same line ARC-45 draws between pinned tabs. Only the Space dots take the drop.
- **Menu items that do nothing here:** grey, like a closed pinned tab, as Move left on the first Space.
- **Importing a bookmark folder:** a card like New Space, with a list of the bookmark folders inside it; folders expand and collapse as in the pinned tabs, and the chosen folder is highlighted. Import is in the accent colour.
- **Import undo:** the same dark bar as after unpinning, for 5 seconds.
- **The focused row:** a 2 px ring in the accent colour inside the row, only while the keyboard has the focus in the pinned tabs.
- **The options page:** Firefox's own look for an add-on's preferences in about:addons: a checkbox with its label and a grey line under it, and a link.

The mock-up uses no Arc art, icons, name or brand. Its icons are simple line drawings made for it; the Space colours are Firefox's container colours.

## Every word

Every word the sidebar shows, in the order the mock-up shows it. Words in braces are filled in: `{folder}` and `{space}` are names, `{count}` is a number. Tooltips are the text Firefox shows when the pointer rests on a button; screen-reader labels are read aloud and never shown.

| Words | Where | Notes |
| --- | --- | --- |
| Address | Header: screen-reader label of the address field | |
| Copy link | Header: tooltip of the copy button | |
| Reload | Header: tooltip of the reload button | |
| Pinned tabs | Screen-reader label of the pinned list | "Pinned tabs" is Arc users' word; the code says "pinned entry" |
| Close tab | Tooltip of the close button on an open pinned entry and on each temporary tab | Closing a pinned entry's tab keeps the entry |
| Moved away from the pinned page | Tooltip of the drift arrow on a drifted entry | |
| Back to the pinned page | Tooltip of the button on a drifted entry | |
| New tab | First row of the temporary tabs | |
| ⌘T | Shortcut hint after "New tab" | Ctrl+T on Windows and Linux |
| Temporary tabs | Screen-reader label of the temporary tabs list | |
| Spaces | Screen-reader label of the Space icons | |
| New Space | Tooltip of the plus after the Space icons; heading of the card that creates a Space | |
| Enter an address | Header: the empty address field, when no tab is open | |
| Personal | Fresh install: the first Space's name | The user can rename it like any Space |
| Nothing pinned yet | Fresh install: heading where the pinned tabs go | Shown whenever a Space has nothing pinned |
| Press ⌘D on a tab to pin it here. Pinned tabs stay when you close them. | Fresh install: text under "Nothing pinned yet" | Ctrl+D on Windows and Linux |
| Delete “{folder}”? | Delete folder confirmation: heading | |
| The folder holds {count} pinned tabs. They are deleted with it. | Delete folder confirmation: first line | "1 pinned tab" in the singular. Counts the folders inside it too |
| Their open tabs stay open, as temporary tabs. | Delete folder confirmation: second line | Shown only when one of them has an open tab |
| Cancel | Both confirmations, New Space, Edit Space and Import a bookmark folder: the button that keeps everything as it was | |
| Delete folder | Delete folder confirmation: the red button; the folder menu's last item, in red | From the menu, an empty folder is deleted without a confirmation |
| Delete the Space “{space}”? | Delete Space confirmation: heading | |
| Its tabs close, and you are logged out of every site you used in it. | Delete Space confirmation: first line | Deleting the Space deletes its container, with its cookies and logins |
| Its {count} pinned tabs are deleted with it. You cannot undo this. | Delete Space confirmation: second line, in red | "1 pinned tab" in the singular; left out when nothing is pinned. The Space's folder is deleted with every folder and pinned tab in it (ARC-25) |
| Delete Space | Delete Space confirmation: the red button | |
| Unpinned | Unpin undo: the bar's text | |
| Undo | Unpin undo and import undo: the bar's button | After an import, deletes the copies it made, and nothing else |
| Link copied | Link copied: the label under the copy button, for 2 seconds | Also after ⌥⇧C (Alt+Shift+C on Windows and Linux), the default key for copying the link (ARC-14) |
| Folder actions | Tooltip of the ⋯ button on a folder, shown on hover | Opens the folder menu, as a right-click on the folder does |
| New folder | Folder menu: first item | On a folder, the new folder goes inside it; a right-click elsewhere in the pinned tabs offers only this item, for a folder at the top |
| Rename folder | Folder menu: second item | |
| Folder name | New folder and rename: the empty field's grey text, and its screen-reader label | |
| Name | New Space and Edit Space: label of the name field | |
| Colour | New Space and Edit Space: label of the colours, and their screen-reader label | Firefox's own container settings say "Color", in US English |
| Blue | Tooltip of a colour | The eight colours are Firefox's container colours, with Firefox's names for them |
| Turquoise | Tooltip of a colour | |
| Green | Tooltip of a colour | |
| Yellow | Tooltip of a colour | |
| Orange | Tooltip of a colour | |
| Red | Tooltip of a colour | |
| Pink | Tooltip of a colour | |
| Purple | Tooltip of a colour | |
| Create Space | New Space: the button that creates it | Enter does the same |
| Edit Space… | Space menu, after a right-click on a Space's dot: first item | |
| Delete Space… | Space menu: second item, in red | Opens the Delete Space confirmation |
| Edit Space | Edit Space: heading of the card | |
| Save | Edit Space: the button that keeps the changes | Enter does the same |
| Import bookmark folder… | Space menu: second item | Opens the Import a bookmark folder card |
| Move left | Space menu: third item, below a line | Grey on the first Space |
| Move right | Space menu: fourth item | Grey on the last Space |
| Import a bookmark folder | Import: heading of the card | |
| Its bookmarks are copied into “{space}”. The folder stays where it is. | Import: the line under the heading | |
| {count} bookmarks | Import: after each folder's name in the list | "1 bookmark" in the singular. Counts the folders inside it too |
| Import | Import: the button that copies the chosen folder | Grey until a folder is chosen; Enter does the same |
| {count} bookmarks imported | Import undo: the bar's text | "1 bookmark imported" in the singular |
| Moved into “{folder}” | Moving by keyboard: read aloud after ⌥→, never shown | Likewise "Moved out of “{folder}”" after ⌥←, and "Moved up" and "Moved down" after ⌥↑ and ⌥↓ |
| Move tabs from outside a Space into the active Space | Options page: label of the adoption setting's checkbox | On after install |
| Firefox opens links from other apps, and ⌘T, outside every Space. With this on, such a tab moves to the active Space at once. With it off, it stays outside every Space, and the sidebar does not list it. | Options page: the grey line under the adoption setting | Ctrl+T on Windows and Linux |
| Open the setup guide | Options page: the link to the guided setup | Already on the page (ARC-41) |

## Choices this proposal makes

These are the points where the proposal picks one option among several. The owner decided the first twelve on 2026-11-30: 1 to 6 in ARC-24 and ARC-25, 7 to 12 in ARC-35. The owner decided choices 13 to 19 on 2026-11-30 in ARC-55.

1. **"Pinned tabs" in the sidebar,** the word Arc users know, while code and tickets keep "pinned entry". Decided by Carsten, 2026-11-30 (ARC-24).
2. **Deleting a Space deletes its bookmark folder too,** with every pinned tab in it, after a confirmation that says in red how many pinned tabs are deleted. Decided by Carsten, 2026-11-30 (ARC-25, option B), instead of keeping the folder.
3. **The first Space after install is "Personal", in blue.** Decided by Carsten, 2026-11-30 (ARC-24).
4. **Space icons are coloured dots,** without a name under them; the name shows on hover. Decided by Carsten, 2026-11-30 (ARC-24).
5. **The Space's name sits above the pinned tabs,** in small grey letters, so the user always sees which Space is active. Decided by Carsten, 2026-11-30 (ARC-24).
6. **The undo bar stays 5 seconds.** Decided by Carsten, 2026-11-30 (ARC-24).
7. **"Link copied" shows under the copy button for 2 seconds,** and the button shows a check. The alternative is a bar at the bottom, like the unpin undo. Decided by Carsten, 2026-11-30 (ARC-35).
8. **Folder actions sit in a menu,** opened by a right-click or by a ⋯ button that shows on hover over a folder. The alternative is a right-click only, which keeps the rows calmer but is harder to find. Decided by Carsten, 2026-11-30 (ARC-35).
9. **Folders are named in place,** in a field inside the row, for a new folder and for renaming. The alternative is a card, like the confirmations. Decided by Carsten, 2026-11-30 (ARC-35).
10. **Creating and editing a Space happen in a card over the sidebar,** with its name and its colour. A new Space gets the first colour no other Space uses, and the sidebar switches to it once it is created. Renaming a Space renames its folder in Firefox's bookmarks too, so the folder keeps the Space's name. Decided by Carsten, 2026-11-30 (ARC-35).
11. **The colours are eight of Firefox's nine container colours.** The ninth, "toolbar", follows the theme and shows as grey, so it would not tell Spaces apart. Decided by Carsten, 2026-11-30 (ARC-35).
12. **Space actions sit in a menu on a right-click of the Space's dot:** Edit Space… and Delete Space…. The alternative is a ⋯ button next to the Space's name above the pinned tabs. Decided by Carsten, 2026-11-30 (ARC-35).
13. **Spaces are reordered by dragging their dots,** with the 2 px accent line of ARC-45's drag and drop, upright between the two dots where the Space would land. The dragged dot fades while it moves. The order sets which Space each number key switches to. The alternative is items in the Space menu only: no drag to learn, but a Space moves one place per click, and the dots, the one place where Spaces are seen in order, would not take a drag where pinned tabs do. Decided by Carsten, 2026-11-30 (ARC-55).
14. **The Space menu also offers Move left and Move right,** one place per click, grey where the Space cannot move further. They are the way without a mouse: the menu key or Shift+F10 opens the menu on a focused dot. The alternative is dragging only, which leaves keyboard and screen-reader users no way to reorder Spaces; or ⌥← and ⌥→ on a focused dot, as in choice 19, which nobody would find without the website. Decided by Carsten, 2026-11-30 (ARC-55).
15. **Importing copies the folder; the folder outside “Spaces” stays as it is.** The folder's bookmarks and subfolders are copied into the Space; the folder itself, its bookmarks, their order and their names are not moved, changed or deleted, so principle 1 holds without a question to ask. Copies are new bookmarks, so Firefox Sync carries them to the user's other devices like any pinned tab. The list offers every bookmark folder in Firefox except the folder “Spaces” and everything in it, so one Space never copies from another. Separators and Firefox's smart folders (place: queries) are left out, as the sidebar cannot show them. The alternative is to move the folder into the Space: no duplicate bookmarks, but it changes the user's bookmarks outside “Spaces”, which the extension must never do without asking, and the user would have to be warned that the folder leaves its place on every synced device. Decided by Carsten, 2026-11-30 (ARC-55).
16. **The import lands in the Space where it was asked for, at the end of its pinned tabs, as the folder's contents** rather than as one folder with its name. Imported into a new, empty Space, the folder then becomes the Space's folder in effect, the first reading of requirement 9; imported into a Space in use, it brings the folder's bookmarks in, the second. It starts from the Space menu, “Import bookmark folder…”. The alternative is to copy the folder as one folder, with its name, which keeps an import tidy in a full Space but adds a level the user drags away in an empty one; or to start the import on the options page, away from the Space it fills. Decided by Carsten, 2026-11-30 (ARC-55).
17. **An import is followed by the undo bar,** as unpinning is: “{count} bookmarks imported” with Undo, for 5 seconds. Undo deletes exactly the copies the import made, all inside the Space's folder. The alternative is no undo: the user deletes the copies by hand, one folder or pinned tab at a time. Decided by Carsten, 2026-11-30 (ARC-55).
18. **The adoption setting is a checkbox on the options page,** on after install, as the extension behaves today, and it takes effect at once, without a Save button. Its line says what turning it off means: links from other apps and ⌘T then open outside every Space, and the sidebar does not list those tabs; the sidebar's own New tab row still opens in the active Space. The alternative is a settings menu in the sidebar, which the sidebar does not have, and which would add a button to every Space for a setting most users never change. Decided by Carsten, 2026-11-30 (ARC-55).
19. **Pinned tabs move by keyboard with ⌥ (Alt) and the arrow keys,** on the row that has the focus: ⌥↑ and ⌥↓ one place up or down within its folder, ⌥→ into the folder right before it in the same folder, at its end, ⌥← out of its folder, to just after it. Plain ↑ and ↓ move the focus between rows, → and ← open and close folders, Enter opens the pinned tab, as in any tree. The keys work only while a pinned row has the focus, and send the same move as a drop (ARC-45). A screen reader hears where the row went. Checked against Firefox's own keys (`browser-sets.inc`) and the extension's (Alt+Shift+C for copying the link; Ctrl+1…9 on Linux, Control+1…9 on macOS, Alt+1…9 on Windows for the Spaces): Decided by Carsten, 2026-11-30 (ARC-55).

    | Keys | macOS | Windows | Linux |
    | --- | --- | --- | --- |
    | ⌥↑, ⌥↓ (Alt+↑, Alt+↓) | Free in Firefox and in macOS | Free in Firefox and in Windows | Free in Firefox |
    | ⌥←, ⌥→ (Alt+←, Alt+→) | Free in Firefox (Back is ⌘←) | **Clash:** Firefox's Back and Forward | **Clash:** Firefox's Back and Forward |
    | The extension's keys | No clash: Alt+Shift+C needs Shift, the Space keys need a digit | No clash: Alt+1…9 need a digit | No clash |

    The clash on Windows and Linux is real but small: Back and Forward are not keys Firefox reserves, so a page that cancels Alt+← should keep Firefox from going back: the shortcut spike (ARC-4) showed the same for Cmd+D in web pages, which Firefox does not reserve either. While a pinned row has the focus, the sidebar takes Alt+← and Alt+→ and the tab does not go back or forward; anywhere else, they stay Firefox's. The build ticket confirms this in a headless Firefox test, since the spike tested a web page, not the sidebar. Other modifiers clash more: Ctrl+↑ and Ctrl+↓ are Mission Control and App Exposé on macOS, Ctrl+Alt with arrows turns the screen on some Windows graphics drivers and switches workspaces in some Linux desktops, and ⌘ with arrows moves to the top or bottom of the page on macOS. The alternative is a “Move to…” item in a menu on each pinned tab, which needs no keys but takes several steps per move and a menu that pinned tabs do not have yet.
