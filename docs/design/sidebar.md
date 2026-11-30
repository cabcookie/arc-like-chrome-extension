# Sidebar proposal: layout, states and wording

GENESIS.md decides the sidebar's parts: a header with the address field, copy and reload; the Space's pinned entries as a tree; the temporary tabs below them; the Space icons at the bottom. It leaves the layout and the wording to the owner. This proposal shows both, so the owner can approve them before the sidebar is built.

ARC-22 drew the first five frames, and the owner approved them on 2026-11-30 (ARC-24, ARC-25). ARC-26 added the rest: the "Link copied" confirmation, the folder actions, and creating, renaming and recolouring a Space. The owner approved those frames, their words and choices 7 to 12 on 2026-11-30 (ARC-35).

The mock-up is [`sidebar.html`](sidebar.html): static HTML and CSS, nothing to install. Open it in any browser. Each frame is the sidebar at Firefox's default sidebar width, 18em (288 px). It follows the browser's light or dark theme, as the sidebar follows Firefox's theme.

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

## How the states look

- **Open pinned entry:** a small dot after the favicon; on hover, a close button. Closing the tab keeps the entry.
- **Closed pinned entry:** title and favicon in grey. A click opens it.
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
| Cancel | Both confirmations, New Space and Edit Space: the button that keeps everything as it was | |
| Delete folder | Delete folder confirmation: the red button; the folder menu's last item, in red | From the menu, an empty folder is deleted without a confirmation |
| Delete the Space “{space}”? | Delete Space confirmation: heading | |
| Its tabs close, and you are logged out of every site you used in it. | Delete Space confirmation: first line | Deleting the Space deletes its container, with its cookies and logins |
| Its {count} pinned tabs are deleted with it. You cannot undo this. | Delete Space confirmation: second line, in red | "1 pinned tab" in the singular; left out when nothing is pinned. The Space's folder is deleted with every folder and pinned tab in it (ARC-25) |
| Delete Space | Delete Space confirmation: the red button | |
| Unpinned | Unpin undo: the bar's text | |
| Undo | Unpin undo: the bar's button | |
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

## Choices this proposal makes

These are the points where the proposal picks one option among several. The owner decided all twelve on 2026-11-30: 1 to 6 in ARC-24 and ARC-25, 7 to 12 in ARC-35.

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
