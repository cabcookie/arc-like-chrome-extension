# 2026-11-30 · ARC-41 · The extension's settings live on its options page (options_ui, src/entrypoints/options/), shown inside about:addons

- Decided by: coding agent on ARC-41
- Why: GENESIS.md says the setup guide reopens "from the extension's settings", and requirement 13 and the adoption switch need a settings place too; Firefox's options page needs no permission, is where users look for an add-on's settings, and keeps the sidebar free of settings; ARC-41 starts it with the one link "Open the setup guide", later settings add to the same page
- Instead of: a settings view inside the sidebar, which ARC-33 owns and which has no room for it, or a separate settings tab opened from the toolbar
- Topics: settings, options-page, setup
