# 2026-11-30 · ARC-57 · A beta fix lands on main first and reaches release/X.Y by `git cherry-pick -x` in a PR, and main moves to the next X.Y.Z once release/X.Y is cut

- Decided by: the ARC-57 coding agent, for pm to review in the PR
- Why: main stays the one place every change is reviewed and tested first, the release branch only receives what main already has, and raising package.json on main keeps the alphas going after the stable tag of the branch's X.Y.Z, which the alpha plan refuses to follow
- Instead of: fixing on the release branch and merging it back to main, which can lose a fix, or leaving main at the branch's version until stable
- Topics: releases, versions, process
