# 2026-11-30 · ARC-57 · A beta tag vX.Y.Z-beta.N is published only when it sits on release/X.Y, names the X.Y.Z in package.json and numbers on from the last beta without a gap

- Decided by: the ARC-57 coding agent, for pm to review in the PR
- Why: the tag is the one thing pm types by hand, so the Beta workflow checks it (`scripts/release/beta.mjs`) before it builds or signs anything, and a beta never follows a stable release of the same X.Y.Z; `beta.mjs --next` prints the right tag
- Instead of: trusting the tag as pushed, which can sign a build from main or skip a number that Firefox's updater then never sees
- Topics: releases, versions, ci
