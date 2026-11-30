import { describe, expect, it } from "vitest";
import { Spaces } from "../../src/core/spaces/spaces";
import { FakeAdapter, OTHER_BOOKMARKS } from "./fake-browser";

describe("the root folder \"Spaces\"", () => {
  it("is created in Other Bookmarks on first start", async () => {
    const adapter = new FakeAdapter();
    await new Spaces(adapter).start();

    const roots = adapter.browser
      .children(OTHER_BOOKMARKS)
      .filter((n) => n.title === "Spaces" && n.url === undefined);
    expect(roots).toHaveLength(1);
  });

  it("is found, not created twice, when it already exists", async () => {
    const adapter = new FakeAdapter();
    const existing = adapter.browser.add(OTHER_BOOKMARKS, "Spaces");

    await new Spaces(adapter).start();

    expect(adapter.browser.children(OTHER_BOOKMARKS).map((n) => n.id)).toEqual([existing]);
  });

  it("is reused across restarts by its id, even when the user renamed it", async () => {
    const adapter = new FakeAdapter();
    await new Spaces(adapter).start();
    const [root] = adapter.browser.children(OTHER_BOOKMARKS);
    root!.title = "My Spaces";

    await new Spaces(new FakeAdapter(adapter.browser)).start();

    expect(adapter.browser.children(OTHER_BOOKMARKS).map((n) => n.id)).toEqual([root!.id]);
  });

  it("leaves every bookmark outside it untouched", async () => {
    const adapter = new FakeAdapter();
    const folder = adapter.browser.add(OTHER_BOOKMARKS, "Work");
    adapter.browser.add(folder, "Example", "https://example.com/");
    const before = structuredClone([...adapter.browser.nodes.values()]);

    await new Spaces(adapter).start();

    for (const node of before) {
      expect(adapter.browser.nodes.get(node.id)).toEqual(node);
    }
  });

  it("creates no Space on first start", async () => {
    const spaces = new Spaces(new FakeAdapter());
    await spaces.start();

    expect(spaces.list()).toEqual([]);
    expect(spaces.active()).toBeUndefined();
  });
});
