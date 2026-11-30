// Fallback for Cmd+D: Firefox keeps the key and creates a bookmark in its
// default folder; the extension sees bookmarks.onCreated for the active tab's
// URL and moves the bookmark into the Space folder. Results go to storage.local.
const log = [];
const save = () => browser.storage.local.set({ log });

const spaceFolder = (async () => {
  const root = await browser.bookmarks.create({ parentId: "unfiled_____", title: "Spaces" });
  const space = await browser.bookmarks.create({ parentId: root.id, title: "Probe Space" });
  log.push({ type: "ready", spaceFolderId: space.id });
  await save();
  return space.id;
})();

browser.bookmarks.onCreated.addListener(async (id, node) => {
  const folderId = await spaceFolder;
  if (!node.url || node.parentId === folderId) return;
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const entry = { type: "onCreated", id, url: node.url, parentId: node.parentId, activeTabUrl: tab?.url };
  if (tab && tab.url === node.url) {
    const moved = await browser.bookmarks.move(id, { parentId: folderId });
    entry.movedTo = moved.parentId;
  }
  log.push(entry);
  save();
});

browser.bookmarks.onRemoved.addListener((id, info) => {
  log.push({ type: "onRemoved", id, url: info.node.url });
  save();
});
