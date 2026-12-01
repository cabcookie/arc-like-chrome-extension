# 2026-12-01 · ARC-91 · The command bar is one Svelte component in src/command-bar/ that reaches the core only through a CommandBarChannel, and every surface mounts it

- Decided by: the ARC-91 coding agent, for pm to review in the PR
- Why: the toolbar popup mounts it now, and the overlay iframe and the new tab page (ARC-94, ARC-95) mount the same component with their own `onclose`; the component, like the sidebar, never calls browser APIs, the channel's Firefox side is `src/adapters/firefox/command-bar-page.ts`, and its words live in `src/command-bar/words.ts`
- Instead of: a bar page per surface, or the bar sending runtime messages itself
- Topics: command-bar, architecture
