import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

async function started() {
  const adapter = new FakeAdapter();
  const core = await startCore(adapter);
  const space = core.spaces.active()!;
  return { adapter, browser: adapter.browser, core, space };
}

// ARC-72: the sidebar renames a pinned tab and edits its address with the
// request editEntry; the core changes that one bookmark.
describe("a pinned tab edited from the sidebar", () => {
  it("is renamed", async () => {
    const { adapter, browser, space } = await started();
    const docs = browser.add(space.folderId, "Docs", "https://docs.example/");

    await adapter.send({ type: "editEntry", id: docs, title: "Guide" });

    expect(browser.nodes.get(docs)).toMatchObject({ title: "Guide", url: "https://docs.example/" });
  });

  it("gets a new name and address, the address as typed, without a scheme", async () => {
    const { adapter, browser, space } = await started();
    const docs = browser.add(space.folderId, "Docs", "https://docs.example/");

    await adapter.send({ type: "editEntry", id: docs, title: "  Guide ", url: "docs.example/v2" });

    expect(browser.nodes.get(docs)).toMatchObject({ title: "Guide", url: "https://docs.example/v2" });
  });

  it("is refused with an empty name or an address that is not http or https", async () => {
    const { adapter, browser, space } = await started();
    const docs = browser.add(space.folderId, "Docs", "https://docs.example/");

    await expect(adapter.send({ type: "editEntry", id: docs, title: " " })).rejects.toThrow();
    await expect(adapter.send({ type: "editEntry", id: docs, title: "Docs", url: "javascript:void 0" })).rejects.toThrow();
    await adapter.send({ type: "editEntry", id: docs, title: "Docs", url: 7 });

    expect(browser.nodes.get(docs)).toMatchObject({ title: "Docs", url: "https://docs.example/" });
  });
});
