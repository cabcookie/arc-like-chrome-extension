# 2026-11-30 · ARC-8 · Alpha, beta and stable are the add-ons browse-like-with-arc-alpha@, browse-like-with-arc-beta@ and browse-like-with-arc@cabcookie.github.io

- Decided by: the ARC-8 coding agent, for pm to review in the PR
- Why: a channel never updates into another when each is its own add-on, and addons.mozilla.org ties an id to its add-on for good, so these ids must never change once a build is signed; the domain is the website's, which the project controls; `scripts/release/channels.mjs` holds them, and a build gets one only when ARC_RELEASE names its tag, so a development build has no id
- Instead of: GUIDs, which say nothing about the add-on, or one id for all channels, which lets an alpha update into stable
- Topics: releases, manifest, firefox
