import { describe, expect, it } from "vitest";
import { pinnedStarted } from "./pinned-started";

// Principle 5: every sidebar action responds within 100 ms on a list of 500
// entries. Measured against the fake adapter, so this is the core's own share.
const BUDGET_MS = 100;

async function fiveHundredEntries() {
  const setup = await pinnedStarted();
  const folders = Array.from({ length: 10 }, (_, i) => setup.add(`Folder ${i}`));
  const entries = Array.from({ length: 500 }, (_, i) =>
    setup.add(`Entry ${i}`, `https://example.com/${i}`, i < 250 ? folders[i % 10] : undefined),
  );
  return { ...setup, folders, entries };
}

async function timed(work: () => Promise<unknown>): Promise<number> {
  const start = performance.now();
  await work();
  return performance.now() - start;
}

describe("on a folder of 500 entries", () => {
  it(`builds the tree in under ${BUDGET_MS} ms`, async () => {
    const { pinned } = await fiveHundredEntries();

    const ms = await timed(() => pinned.tree());

    expect(ms).toBeLessThan(BUDGET_MS);
  });

  it(`answers each action in under ${BUDGET_MS} ms`, async () => {
    const { pinned, browser, space, folders, entries } = await fiveHundredEntries();
    const temporary = browser.tabs.add("https://temporary.example/", space.containerId);
    await pinned.tree();

    const actions: [string, () => Promise<unknown>][] = [
      ["open", () => pinned.open(entries[499]!)],
      ["focus", () => pinned.open(entries[499]!)],
      ["move", () => pinned.move(entries[0]!, { parentId: space.folderId, index: 0 })],
      ["createFolder", () => pinned.createFolder(space.folderId, "New")],
      ["renameFolder", () => pinned.renameFolder(folders[0]!, "Renamed")],
      ["editEntry", () => pinned.editEntry(entries[250]!, { title: "Renamed", url: "https://example.com/new" })],
      ["pinTab", () => pinned.pinTab(temporary.id, { parentId: folders[2]!, index: 10 })],
      ["deleteFolder", () => pinned.deleteFolder(folders[1]!, { confirmed: true })],
      ["tree after a change", () => pinned.tree()],
    ];
    for (const [name, action] of actions) {
      expect(await timed(action), name).toBeLessThan(BUDGET_MS);
    }
  });

  it(`follows one bound tab's navigation in under ${BUDGET_MS} ms with 500 bound tabs`, async () => {
    const { pinned, browser, entries } = await fiveHundredEntries();
    for (const id of entries) await pinned.open(id);
    await pinned.tree();
    const tabId = [...browser.tabs.open.keys()].at(-1)!;

    const ms = await timed(async () => {
      browser.tabs.navigate(tabId, "https://blog.example/post", "A post");
      await pinned.tree();
    });

    expect(ms).toBeLessThan(BUDGET_MS);
    const tree = (await pinned.tree())!;
    expect(tree.children.find((node) => node.id === entries[499])).toMatchObject({ drifted: true });
  });
});
