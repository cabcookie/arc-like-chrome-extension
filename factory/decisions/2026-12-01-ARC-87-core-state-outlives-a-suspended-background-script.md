# 2026-12-01 · ARC-87 · Core state that must outlive a suspended background script is stored, and in-memory state holds only work shorter than Firefox's idle timeout

- Decided by: the ARC-87 coding agent, for pm to review in the PR
- Why: Firefox suspends the extension's event page after 30 seconds without events while no sidebar port is open, and starts a new core on the next event; state kept only in memory is gone then. State that lasts while Firefox runs (such as split pairs) goes to storage.session, state that outlives a restart to storage.local; memory is fine for a cache the core rebuilds at start and for work that ends within seconds (an undo burst, a tab waiting for its first page)
- Instead of: keeping the background script awake (a persistent background is not allowed in Manifest V3, and an open port as a keep-alive would cost the user memory for nothing)
- Topics: core, background, storage, split-pair
