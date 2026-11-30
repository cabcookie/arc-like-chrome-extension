import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

// Requirement 9 (ARC-36): the key for position n switches to the n-th Space in
// the sidebar's order, through the same switch action as the Space icons.
async function threeSpaces() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  const work = await core.spaces.create({ name: "Work", color: "blue" });
  const home = await core.spaces.create({ name: "Home", color: "green" });
  const club = await core.spaces.create({ name: "Club", color: "pink" });
  return { adapter, core, work, home, club };
}

describe("switching Spaces with the keyboard", () => {
  it("switches to the Space at the key's position", async () => {
    const { adapter, core, home, club } = await threeSpaces();

    await adapter.browser.pressCommand("switch-space-2");
    expect(core.spaces.active()?.id).toBe(home.id);

    await adapter.browser.pressCommand("switch-space-3");
    expect(core.spaces.active()?.id).toBe(club.id);
  });

  it("does nothing when there is no Space at the key's position", async () => {
    const { adapter, core, home } = await threeSpaces();
    await core.spaces.switchTo(home.id);

    await adapter.browser.pressCommand("switch-space-4");
    await adapter.browser.pressCommand("switch-space-9");

    expect(core.spaces.active()?.id).toBe(home.id);
  });

  it("does nothing before any Space exists", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);

    await adapter.browser.pressCommand("switch-space-1");

    expect(core.spaces.active()).toBeUndefined();
  });

  it("follows the Spaces' order after they were reordered", async () => {
    const { adapter, core, work, home, club } = await threeSpaces();
    await core.spaces.reorder([club.id, work.id, home.id]);

    await adapter.browser.pressCommand("switch-space-1");
    expect(core.spaces.active()?.id).toBe(club.id);

    await adapter.browser.pressCommand("switch-space-3");
    expect(core.spaces.active()?.id).toBe(home.id);
  });

  it("ignores commands that are not a Space key", async () => {
    const { adapter, core, work } = await threeSpaces();

    for (const name of ["switch-space-0", "switch-space-10", "switch-space-x", "copy-url", "_execute_sidebar_action"]) {
      await adapter.browser.pressCommand(name);
    }

    expect(core.spaces.active()?.id).toBe(work.id);
  });

  it("shows the new Space's entries and tabs, as switching by icon does", async () => {
    const { adapter, core, home } = await threeSpaces();
    adapter.browser.add(home.folderId, "Home page", "https://home.example/");
    adapter.browser.tabList.add("https://temporary.example/", home.containerId, "Temporary");
    await new Promise((done) => setTimeout(done, 0));

    await adapter.browser.pressCommand("switch-space-2");

    await expect(adapter.send({ type: "pinnedTree" })).resolves.toMatchObject({
      id: home.folderId,
      children: [expect.objectContaining({ title: "Home page" })],
    });
    await expect(adapter.send({ type: "temporaryTabs" })).resolves.toEqual([
      expect.objectContaining({ url: "https://temporary.example/" }),
    ]);
  });
});
