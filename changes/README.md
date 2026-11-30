# Change fragments

Every pull request that changes the product, that is the extension's source in `src/` or `public/` or its manifest in `wxt.config.ts`, adds one change fragment to this folder. The alpha release notes are made from the fragments; CI's `changes` check fails a product-changing pull request without one (`pnpm repo:changes` runs the same check locally).

A fragment is one Markdown file per pull request, named after its ticket: `changes/ARC-<number>-<slug>.md`, with a lowercase slug, for example `changes/ARC-12-pin-with-cmd-d.md`. It starts with a front matter that gives its type, followed by one or two sentences for the user:

```markdown
---
type: added
---

Cmd+D pins the current tab: it becomes a pinned entry in the active Space.
```

The type is one of:

| Type | For |
| --- | --- |
| `added` | a new feature |
| `changed` | a change to how an existing feature works |
| `fixed` | a bug fix |
| `removed` | a feature that is gone |
| `security` | a fix that protects the user's data or a Space's isolation |

Write for the people who use the extension, in the words of GENESIS.md's vocabulary: what they can do now, not how the code does it.
