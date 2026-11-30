# 2026-11-30 · ARC-2 · GitHub Actions in every workflow are pinned to an exact release tag such as v4.2.2, or to a full commit SHA

- Decided by: the ARC-2 coding agent, for pm to review in the PR
- Why: an exact tag is readable and does not move with a new major or minor release; `tests/ci.test.ts` refuses any other reference in `.github/workflows/`, and pnpm itself is installed at an exact version
- Instead of: floating major tags such as `@v4`, which change under us, or SHAs everywhere, which are safer against a re-tagged release but unreadable; a SHA stays allowed where a reviewer asks for one
- Topics: ci, dependencies
