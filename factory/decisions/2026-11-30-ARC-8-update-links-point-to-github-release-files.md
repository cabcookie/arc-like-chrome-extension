# 2026-11-30 · ARC-8 · The alpha update manifest links each version to its signed file in the GitHub release, and the website hosts only the newest file for installing

- Decided by: the ARC-8 coding agent, for pm to review in the PR
- Why: a release file never moves, so every version in the update manifest stays valid without copying old files into each deploy; the website serves the newest file itself, because GitHub Pages sends .xpi files as an add-on, so Firefox offers to install it on click; each entry carries the file's sha256 hash from the release
- Instead of: every signed file on the website, which grows each deploy, or install links to GitHub, which Firefox only downloads
- Topics: website, releases, updates
