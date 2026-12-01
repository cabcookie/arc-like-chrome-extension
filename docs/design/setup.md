# Guided setup: steps and wording

GENESIS.md asks for a setup page after install that walks through Firefox's own settings, one step at a time with pictures (requirement 12). ARC-41 builds it. The page changes no setting and calls no API that changes one: the user makes each change in Firefox. It makes no network call.

The page opens once after a fresh install, not after an update. The user opens it again from the extension's options page (in `about:addons`, the extension's Preferences tab; Options on Windows), through the link "Open the setup guide".

## The screens

Each step is one screen: a step count, the title, a drawing, why the step helps, where the setting is, and notes. "Next" leads to the next step; "Skip setup" on every screen ends the guide. After the last step, or after "Skip setup", the page says how to open the guide again.

| # | Step | Shown in |
| --- | --- | --- |
| 1 | Turn on vertical tabs | Every build |
| 2 | Collapse Firefox's tab list | Every build |
| 3 | Show the extension in the sidebar | Every build |
| 4 | Ctrl+Tab in recently used order (ARC-16): with the other Spaces' tabs hidden, it stays inside the active Space | Every build |
| 5 | How pinning works (ARC-13) | Every build |
| 6 | Keep the extension's new tab page when Firefox's notice asks (ARC-95, choice 29 of docs/design/sidebar.md), and where to switch back | Every build |
| 7 | One channel per Firefox profile, because alpha, beta and stable share the "Spaces" bookmark folder | Alpha and beta only |

Firefox's names in the steps were read from the en-US strings of Firefox 140.17.0esr and Firefox 161.0. Where the two differ, the step names both: "Browser Layout" (140 ESR) and "Browser layout" (161) in Settings, "General" (140 ESR) and "Tabs and browsing" (161) for the vertical tabs and Ctrl+Tab settings, the "Interaction" heading that 161 adds under Tabs, and "Sidebar settings" (140 ESR) and "Settings" (161) in Customize Sidebar.

## The pictures

Each step has a line drawing of Firefox's window, made for the page: no screenshot, no Arc art, icons, name or brand. The drawings take the page's colours, so they follow Firefox's light or dark theme; the accent colour marks what the step is about.

## Every word

Every word the setup page and the options page show. Words in braces are filled in: `{n}` and `{total}` are numbers. The drawings carry no words; screen readers read each drawing as its step's title.

| Words | Where | Notes |
| --- | --- | --- |
| Set up Firefox for Browse-like-with-Arc | Heading on every screen | |
| A few of Firefox's own settings give it Arc's layout. This page changes none of them: you make each change yourself, and you can skip any step. | Under the heading, on every step | |
| Step {n} of {total} | Above each step's title | 6 steps in stable, 7 in alpha and beta |
| Next | Main button on every step | After the last step it ends the guide |
| Skip setup | Second button on every step | |
| You're all set | Heading after the last step | |
| Setup skipped | Heading after "Skip setup" | |
| To open this guide again, type about:addons in the address bar, choose Browse-like-with-Arc, then Preferences (Options on Windows), and click “Open the setup guide”. You can close this tab now. | Under "You're all set" and "Setup skipped" | Firefox names the tab Preferences on macOS and Linux, Options on Windows |
| Firefox 140 ESR and current Firefox | Label of a place that is the same in both | |
| Firefox 140 ESR | Label of a place in Firefox 140 ESR only | |
| Current Firefox | Label of a place in current Firefox only | |
| Turn on vertical tabs | Step 1: title | |
| Arc keeps its tabs on the side. Firefox can do the same. | Step 1: why | |
| Settings → General → Browser Layout → Vertical tabs | Step 1: place in Firefox 140 ESR | |
| Settings → Tabs and browsing → Browser layout → Vertical tabs | Step 1: place in current Firefox | |
| Open Settings from Firefox's menu, the ☰ button at the right of the toolbar. | Step 1: note | |
| Or right-click the tab bar and choose “Turn on Vertical Tabs”. | Step 1: note | Firefox's own menu item, the same in both versions |
| Collapse Firefox's tab list | Step 2: title | |
| Collapsed, Firefox's tab list shows only icons, and this extension's sidebar gets the room. | Step 2: why | |
| Toolbar → Sidebar button, at the left → Collapse sidebar | Step 2: place in both versions | "Collapse sidebar" is the button's tooltip |
| To see the tab list when the pointer is over it, right-click the tab list, choose “Customize Sidebar”, and turn on “Expand sidebar on hover”. | Step 2: note | |
| Firefox 140 ESR lists it under “Sidebar settings”, current Firefox under “Settings”. | Step 2: note | |
| Show the extension in the sidebar | Step 3: title | |
| Your Spaces, pinned tabs and temporary tabs live in this extension's sidebar. | Step 3: why | |
| Sidebar → the extension's icon, below Firefox's own tools | Step 3: place in both versions | |
| Menu bar → View → Sidebar → Browse-like-with-Arc | Step 3: place in both versions | Alpha and beta builds carry their stage after the name (ARC-27) |
| Firefox adds the icon when the extension is installed. Its panel opens next to your tabs. | Step 3: note | |
| Switch tabs in recently used order | Step 4: title | |
| Ctrl+Tab then goes back to the tab you used last, as in Arc, and stays inside the active Space. | Step 4: why | |
| Settings → General → Tabs → Ctrl+Tab cycles through tabs in recently used order | Step 4: place in Firefox 140 ESR | |
| Settings → Tabs and browsing → Tabs → Interaction → Ctrl+Tab cycles through tabs in recently used order | Step 4: place in current Firefox | |
| Pin a tab with Firefox's bookmark | Step 5: title | |
| Bookmark a tab and it becomes a pinned tab of the active Space. | Step 5: why | "Pinned tab" is the sidebar's word (ARC-24) |
| Keyboard → ⌘D on macOS, Ctrl+D on Windows and Linux | Step 5: place in both versions | |
| Address bar → the star | Step 5: place in both versions | |
| Menu bar → Bookmarks → Bookmark Current Tab… | Step 5: place in both versions | |
| Firefox's panel names the folder “Bookmarks Toolbar”, but the bookmark lands in the Space's folder. | Step 5: note | |
| To unpin, bookmark a pinned tab again and click “Remove bookmark” in the panel. | Step 5: note | |
| On a page another Space has pinned, ⌘D or Ctrl+D edits that Space's pinned tab. To pin the page here too, right-click its tab in the sidebar and choose “Pin tab”, or drag the tab up into the pinned tabs. | Step 5: note | Firefox's ⌘D finds the page's bookmark in any folder and opens it for editing, so only the sidebar's own pin makes a second one (choice 26 of docs/design/sidebar.md, ARC-73) |
| To bookmark without the panel, untick “Show editor when saving” in it. | Step 5: note | |
| Keep the new tab page | Step 6: title | |
| ⌘T and Ctrl+T open this extension's new tab page in the active Space. The first time, Firefox asks whether to keep it. | Step 6: why | ⌘T on macOS, Ctrl+T on Windows and Linux |
| Firefox's notice “Your new tab has changed.” → Keep Changes | Step 6: place in both versions | Firefox's own words in its notice, read in Firefox 161 |
| Do not disable the extension to undo the change: that turns off its Spaces and sidebar too, not only its new tab page. | Step 6: note | |
| To go back to Firefox's own new tab page, open Settings → Home → New tabs and choose “Firefox Home (Default)”. Current Firefox names Home “Home and startup”. The extension stays on. | Step 6: note | Firefox 161 calls the pane "Home and startup"; its New tabs menu lists the extension beside Firefox Home and Blank Page |
| Run one channel per Firefox profile | Step 7: title | Alpha and beta only |
| Alpha, beta and the stable version all use the same “Spaces” bookmark folder, so only one of them may run in a Firefox profile. | Step 7: why | |
| Address bar → about:addons → Extensions | Step 7: place in both versions | |
| Keep one Browse-like-with-Arc enabled there, and disable or remove the others. | Step 7: note | |
| Move tabs from outside a Space into the active Space | Options page: the adoption checkbox, on after install (ARC-60, frame 18) | Applies at once, with no Save button |
| Firefox opens links from other apps, and Ctrl+T, outside every Space. With this on, such a tab moves to the active Space at once. With it off, it stays outside every Space, and the sidebar does not list it. | Options page: grey line under the adoption checkbox | ⌘T on macOS, Ctrl+T on Windows and Linux |
| Open the setup guide | Options page: the link to the setup page | |
| Close unused temporary tabs | Options page: label of the clean-up drop-down (ARC-92, frame 32) | Shown only while the flag temporary-tab-clean-up is on |
| After 12 hours | Options page: a period in the clean-up drop-down | |
| After 24 hours | Options page: a period in the clean-up drop-down | |
| After 7 days | Options page: a period in the clean-up drop-down | The default |
| Never | Options page: the last item of the clean-up drop-down | Turns the clean-up off |
| A temporary tab you have not looked at for that long closes on its own; the time runs on while Firefox is closed. Pinned tabs, the tab you are looking at and tabs playing sound stay open. Firefox lists closed tabs in History, under Recently Closed Tabs. | Options page: the grey line under the clean-up drop-down | “History” and “Recently Closed Tabs” are Firefox's own menu names |
| Forget visited pages | Options page: the button that empties the command bar's visited pages (ARC-92, frame 32) | Shown only while the flag command-bar is on; no confirmation |
| The command bar keeps the pages you visit in each Space, on this device only, to find them again. This forgets them in every Space. Firefox's own history stays as it is. | Options page: the grey line under Forget visited pages | |
| Experimental features | Options page: heading of the section, below a line (ARC-92, frame 32) | GENESIS.md's name for the switch (requirement 13) |
| Turn on experimental features | Options page: label of the section's checkbox | Off after install; applies at once, with no Save button |
| Features that are not finished. They can change or go away with an update. None of them touches your bookmarks or lets one Space see another's logins. | Options page: the grey line under the checkbox | Under it, one line per feature: its name and what it does, from `src/core/experimental/features.ts` |
| This version has no experimental features. | Options page: in place of the list, while there are none | |
| Switch versions | Options page: heading of the last section, below a line (ARC-117, frame 41) | Choice 52 |
| Try new features earlier in the beta | Options page, in the stable version: the link at the top of Switch versions, to the website's page on switching (frame 41) | Moved from Experimental features (choice 52); the beta, the alpha and a development build read “Switch to another version” instead (choice 51) |
| Export settings… | Options page: the button that saves the settings in a file (frame 41) | A plain download (choice 58) |
| Saves your settings and your Spaces in a file, to import in another version, such as the beta. Your pinned tabs are bookmarks and stay without it. | Options page: the grey line under Export settings… | |
| Import settings… | Options page: the button that opens Firefox's file picker for a settings file (frame 41) | Choice 58 |
| Takes the settings and the Spaces from a file that Export settings saved. A Space here that holds pinned tabs stays. | Options page: the grey line under Import settings… | The lines after an export or an import are in docs/design/sidebar.md's words table (frames 43 to 47) |
