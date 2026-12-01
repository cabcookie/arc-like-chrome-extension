# 2026-12-01 · ARC-117 · The options page's channel link reads "Switch to another version" in the beta, the alpha and a development build, and "Try new features earlier in the beta" only in the stable version

- Decided by: the ARC-117 coding agent, for pm to review in the PR
- Why: choice 51 says "a development build shows the beta's link", read as the link the beta shows; a development build is no stable version, so offering it the beta would mislead, as it would the beta itself. The words come from `__ARC_CHANNEL__` through `src/entrypoints/setup/channel.ts`
- Instead of: reading "the beta's link" as the link to the beta, "Try new features earlier in the beta", in a development build
- Topics: options, channels, wording
