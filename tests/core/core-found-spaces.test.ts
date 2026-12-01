import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, OTHER_BOOKMARKS } from "./fake-browser";

// ARC-115, choice 56 of ARC-112: with no Spaces stored, the first start makes a
// Space of each folder directly in "Spaces", and makes no "Personal".
describe("the first start with folders in \"Spaces\"", () => {
  /** A browser whose "Spaces" holds the folders Work and Home, as an earlier version left them. */
  const leftBehind = () => {
    const adapter = new FakeAdapter();
    const root = adapter.browser.add(OTHER_BOOKMARKS, "Spaces");
    const work = adapter.browser.add(root, "Work");
    adapter.browser.add(work, "Example", "https://example.com/");
    adapter.browser.add(root, "A loose bookmark", "https://example.org/");
    const home = adapter.browser.add(root, "Home");
    const nested = adapter.browser.add(home, "Recipes");
    adapter.browser.add(nested, "Soup", "https://example.net/");
    return { adapter, root, work, home };
  };

  it("makes a Space of each folder, in the folders' order, with the folder's name and folder", async () => {
    const { adapter, work, home } = leftBehind();

    const core = await startCore(adapter);

    expect(core.spaces.list()).toEqual([
      expect.objectContaining({ name: "Work", folderId: work, order: 0 }),
      expect.objectContaining({ name: "Home", folderId: home, order: 1 }),
    ]);
    expect(core.spaces.active()).toMatchObject({ name: "Work" });
  });

  it("gives each Space the first colour no other Space uses", async () => {
    const { adapter } = leftBehind();

    const core = await startCore(adapter);

    expect(core.spaces.list().map((space) => space.color)).toEqual(["blue", "turquoise"]);
  });

  it("gives each Space a new container of its own, with the Space's name and colour", async () => {
    const { adapter } = leftBehind();

    const core = await startCore(adapter);

    const [work, home] = core.spaces.list();
    expect(work!.containerId).not.toBe(home!.containerId);
    expect(adapter.browser.containers.get(work!.containerId)).toMatchObject({ name: "Work", color: "blue" });
    expect(adapter.browser.containers.get(home!.containerId)).toMatchObject({ name: "Home", color: "turquoise" });
  });

  it("changes nothing in the bookmarks", async () => {
    const { adapter } = leftBehind();
    const before = structuredClone([...adapter.browser.nodes.values()]);

    await startCore(adapter);

    expect([...adapter.browser.nodes.values()]).toEqual(before);
  });

  it("stores the Spaces, so the next start keeps them as they are", async () => {
    const { adapter } = leftBehind();
    const first = await startCore(adapter);

    const again = await startCore(new FakeAdapter(adapter.browser));

    expect(again.spaces.list()).toEqual(first.spaces.list());
  });

  it("makes \"Personal\" when \"Spaces\" holds no folder", async () => {
    const adapter = new FakeAdapter();
    const root = adapter.browser.add(OTHER_BOOKMARKS, "Spaces");
    adapter.browser.add(root, "A loose bookmark", "https://example.org/");

    const core = await startCore(adapter);

    expect(core.spaces.list()).toEqual([expect.objectContaining({ name: "Personal", color: "blue" })]);
  });

  it("makes \"Personal\" when there is no \"Spaces\"", async () => {
    const adapter = new FakeAdapter();
    const other = adapter.browser.add(OTHER_BOOKMARKS, "Work");
    adapter.browser.add(other, "Example", "https://example.com/");

    const core = await startCore(adapter);

    expect(core.spaces.list().map((space) => space.name)).toEqual(["Personal"]);
  });

  it("finds no folders once Spaces are stored, even when one was deleted", async () => {
    const { adapter, root } = leftBehind();
    const first = await startCore(adapter);
    await first.spaces.delete(first.spaces.list()[1]!.id);
    adapter.browser.add(root, "Later");

    const again = await startCore(new FakeAdapter(adapter.browser));

    expect(again.spaces.list().map((space) => space.name)).toEqual(["Work"]);
  });
});
