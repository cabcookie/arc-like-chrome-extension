# 2026-12-01 · ARC-118 · pm merges a PR only when its branch is not behind main; a branch that is behind gets main merged in, and CI runs again on the new head before the merge

- Decided by: pm, for ARC-118
- Why: PRs #97 (ARC-115) and #98 (ARC-114) were each green against an older main and merged without a text conflict, but together they broke the type check on main (two methods named `Spaces.adopt`), and the alpha built from that main had a broken first start. CI on the merged result is the only check that sees such a clash
- Instead of: merging any PR whose own head is green and that GitHub calls mergeable, or asking the owner to turn on "Require branches to be up to date before merging" in the ruleset (still open to the owner, and it would enforce the same rule)
- Topics: process, merge, ci
