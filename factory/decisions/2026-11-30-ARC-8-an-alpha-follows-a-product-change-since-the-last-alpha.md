# 2026-11-30 · ARC-8 · A push to main makes the next alpha when the product changed since the last alpha tag, numbered on from that tag for the X.Y.Z in package.json

- Decided by: the ARC-8 coding agent, for pm to review in the PR
- Why: comparing with the last alpha tag instead of the previous commit means a failed or skipped run is caught up by the next push, and the notes collect every change fragment added since that tag; the X.Y.Z comes from package.json, which starts at 0.1.0, and an X.Y.Z already released as stable gets no more alphas until package.json is raised
- Instead of: one alpha per push judged by that push alone, which loses changes when a run fails, or a counter stored outside git
- Topics: releases, versions, ci
