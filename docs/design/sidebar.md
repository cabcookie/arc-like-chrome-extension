# Sidebar proposal: layout, states and wording

GENESIS.md decides the sidebar's parts: a header with the address field, copy and reload; the Space's pinned entries as a tree; the temporary tabs below them; the Space icons at the bottom. It leaves the layout and the wording to the owner. This proposal shows both, so the owner can approve them before the sidebar is built (ARC-22).

The mock-up is [`sidebar.html`](sidebar.html): static HTML and CSS, nothing to install. Open it in any browser. Each frame is the sidebar at Firefox's default sidebar width, 18em (288 px). It follows the browser's light or dark theme, as the sidebar follows Firefox's theme.

Once the owner approves it, the mock-up is the reference for the sidebar's UI ticket.

## The frames

| Frame | What it shows |
| --- | --- |
| A Space in use | The header; the Space's name; pinned entries with an open tab, a closed tab and a drifted tab; a folder inside a folder, and a collapsed folder; the temporary tabs; the Space icons with the active Space |
| A fresh install | One Space with nothing pinned and no tab open |
| Deleting a folder that holds pinned tabs | The confirmation over the sidebar |
| Deleting a Space | The confirmation over the sidebar |
| Unpinning, with undo | The tab moved to the temporary tabs, and the bar that offers to undo it |

## How the states look

- **Open pinned entry:** a small dot after the favicon; on hover, a close button. Closing the tab keeps the entry.
- **Closed pinned entry:** title and favicon in grey. A click opens it.
- **The tab the user is looking at:** a highlighted row, in either list.
- **Drifted entry:** the new page's title in italics, an arrow after it, and a button that takes the tab back to the pinned page.
- **Folders:** a chevron and a folder icon; each level is indented. Collapsed folders show a chevron pointing right.
- **Temporary tabs:** below a thin line, under a "New tab" row, newest first; each has a close button on hover.
- **Space icons:** one dot per Space, in its container's colour; the active Space has a ring. Hovering a dot shows the Space's name. A plus at the end creates a Space.
- **Confirmations:** a card over the sidebar, not a browser dialog, with the destructive button in red on the right.
- **Unpin undo:** a dark bar above the Space icons for 5 seconds, with "Undo".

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
| Enter an address | Header: the empty address field, when no tab is open | |
| Nothing pinned yet | Fresh install: heading where the pinned tabs go | Shown whenever a Space has nothing pinned |
| Press ⌘D on a tab to pin it here. Pinned tabs stay when you close them. | Fresh install: text under "Nothing pinned yet" | Ctrl+D on Windows and Linux |
| Delete “{folder}”? | Delete folder confirmation: heading | |
| The folder holds {count} pinned tabs. They are deleted with it. | Delete folder confirmation: first line | "1 pinned tab" in the singular. Counts the folders inside it too |
| Their open tabs stay open, as temporary tabs. | Delete folder confirmation: second line | Shown only when one of them has an open tab |
| Cancel | Both confirmations, New Space and Edit Space: the button that keeps everything as it was | |
| Delete folder | Delete folder confirmation: the red button; the folder menu's last item, in red | From the menu, an empty folder is deleted without a confirmation |
| Delete the Space “{space}”? | Delete Space confirmation: heading | |
| Its tabs close, and you are logged out of every site you used in it. | Delete Space confirmation: first line | Deleting the Space deletes its container, with its cookies and logins |
| Its {count} pinned tabs stay in Firefox’s bookmarks, in Other Bookmarks › Spaces › {space}. | Delete Space confirmation: second line | "1 pinned tab" in the singular; left out when nothing is pinned. "Other Bookmarks" is Firefox's own name for the folder, in the user's language |
| Delete Space | Delete Space confirmation: the red button | |
| Unpinned | Unpin undo: the bar's text | |
| Undo | Unpin undo: the bar's button | |
| Folder actions | Tooltip of the ⋯ button on a folder, shown on hover | Opens the folder menu, as a right-click on the folder does |
| New folder | Folder menu: first item | On a folder, the new folder goes inside it; right-click elsewhere in the pinned tabs offers only this item, for a folder at the top |
| Rename folder | Folder menu: second item | |
| Folder name | New folder and rename: the empty field's grey text, and its screen-reader label | |
| New Space | Tooltip of the plus after the Space icons; heading of the card that creates a Space | |
| Name | New Space and Edit Space: label of the name field | |
| Colour | New Space and Edit Space: label of the colours, and their screen-reader label | |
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
| Link copied | Link copied: the label under the copy button, for 2 seconds | Also after ⌘⇧C (Ctrl+Shift+C on Windows and Linux) |

## Choices this proposal makes

These are the points where the proposal picks one option among several. pm puts them to the owner with the mock-up.

1. **"Pinned tabs" in the sidebar,** the word Arc users know, while code and tickets keep "pinned entry".
2. **Deleting a Space keeps its bookmark folder.** The pinned tabs stay in Firefox's bookmarks; the confirmation says where. The alternative is to delete the folder too, with a stronger warning.
3. **The first Space after install.** The mock-up names it "Personal" as sample data; its name and colour are still open.
4. **Space icons are coloured dots,** without a name under them; the name shows on hover. The alternative is an initial letter or an icon the user picks.
5. **The Space's name sits above the pinned tabs,** in small grey letters, so the user always sees which Space is active.
6. **The undo bar stays 5 seconds.**
