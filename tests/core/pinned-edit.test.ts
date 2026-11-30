import { describe, expect, it, vi } from "vitest";
import { pinnedStarted } from "./pinned-started";

// ARC-72, choices 20, 22 and 23 of the mock-up approved in ARC-70: renaming a
// pinned tab and editing its address change that one bookmark's title and
// URL, and nothing else. A new address never reloads the open tab; when the
// tab shows another page, the pinned tab shows as drifted.

interface Entry {
  id: string;
  title: string;
  url: string;
  open: boolean;
  drifted: boolean;
  current?: { title: string; url: string };
}

const entry = (tree: unknown, id: string) =>
  (tree as { children: Entry[] }).children.find((n) => n.id === id);

describe("editing a pinned tab", () => {
  it("renames its bookmark and changes nothing else", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/guide");
    const blog = add("Blog", "https://blog.example/");

    await pinned.editEntry(docs, { title: "Guide" });

    expect(browser.nodes.get(docs)).toMatchObject({ title: "Guide", url: "https://docs.example/guide" });
    expect(browser.nodes.get(blog)).toMatchObject({ title: "Blog", url: "https://blog.example/" });
  });

  it("changes its bookmark's title and URL, and only this bookmark's, not the same page's in another Space", async () => {
    const { pinned, browser, spaces, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/guide");
    const other = await spaces.create({ name: "Private", color: "green" });
    const there = add("Docs", "https://docs.example/guide", other.folderId);

    await pinned.editEntry(docs, { title: "Guide", url: "https://docs.example/v2/guide" });

    expect(browser.nodes.get(docs)).toMatchObject({ title: "Guide", url: "https://docs.example/v2/guide" });
    expect(browser.nodes.get(there)).toMatchObject({ title: "Docs", url: "https://docs.example/guide" });
    expect(entry(await pinned.tree(), docs)).toMatchObject({ title: "Guide", url: "https://docs.example/v2/guide" });
  });

  it("refuses a bookmark outside the active Space's folder, and a folder", async () => {
    const { pinned, browser, spaces, add } = await pinnedStarted();
    const projects = add("Projects");
    const other = await spaces.create({ name: "Private", color: "green" });
    const there = add("Mail", "https://mail.example/", other.folderId);

    await expect(pinned.editEntry(there, { title: "Post" })).rejects.toThrow();
    await expect(pinned.editEntry(projects, { title: "Work" })).rejects.toThrow();

    expect(browser.nodes.get(there)?.title).toBe("Mail");
    expect(browser.nodes.get(projects)?.title).toBe("Projects");
  });

  it("refuses an address that is not http or https, and an empty name", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/guide");

    await expect(pinned.editEntry(docs, { title: "Docs", url: "javascript:alert(1)" })).rejects.toThrow();
    await expect(pinned.editEntry(docs, { title: "Docs", url: "file:///etc/passwd" })).rejects.toThrow();
    await expect(pinned.editEntry(docs, { title: "  " })).rejects.toThrow();

    expect(browser.nodes.get(docs)).toMatchObject({ title: "Docs", url: "https://docs.example/guide" });
  });
});

describe("a new address for an open pinned tab", () => {
  async function boundDocs() {
    const setup = await pinnedStarted();
    const docs = setup.add("Docs", "https://docs.example/guide");
    await setup.pinned.open(docs);
    const [tabId] = setup.browser.tabs.open.keys();
    return { ...setup, docs, tabId: tabId! };
  }

  it("leaves the tab on its page, which then shows as drifted", async () => {
    const { pinned, adapter, docs, tabId, browser } = await boundDocs();
    const navigate = vi.spyOn(adapter.tabs, "navigate");
    const reload = vi.spyOn(adapter.tabList, "reload");

    await pinned.editEntry(docs, { title: "Docs", url: "https://docs.example/v2/guide" });

    expect(navigate).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
    expect(browser.tabs.open.get(tabId)?.url).toBe("https://docs.example/guide");
    expect(entry(await pinned.tree(), docs)).toMatchObject({
      url: "https://docs.example/v2/guide",
      open: true,
      drifted: true,
      current: { url: "https://docs.example/guide" },
    });
  });

  it("is loaded by Back to the pinned page", async () => {
    const { pinned, docs, tabId, browser } = await boundDocs();
    await pinned.editEntry(docs, { title: "Docs", url: "https://docs.example/v2/guide" });

    await pinned.takeBack(docs);

    expect(browser.tabs.open.get(tabId)?.url).toBe("https://docs.example/v2/guide");
    expect(entry(await pinned.tree(), docs)).toMatchObject({ open: true, drifted: false });
  });

  it("matches the tab when it is the page the tab shows", async () => {
    const { pinned, docs, tabId, browser } = await boundDocs();
    browser.tabs.navigate(tabId, "https://docs.example/v2/guide", "Guide v2");
    await expect.poll(async () => entry(await pinned.tree(), docs)?.drifted).toBe(true);

    await pinned.editEntry(docs, { title: "Docs", url: "https://docs.example/v2/guide" });

    expect(entry(await pinned.tree(), docs)).toMatchObject({ open: true, drifted: false });
  });
});
