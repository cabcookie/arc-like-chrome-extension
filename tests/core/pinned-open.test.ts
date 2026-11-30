import { describe, expect, it } from "vitest";
import { pinnedStarted } from "./pinned-started";

const entry = (tree: unknown, id: string) =>
  (tree as { children: { id: string; open?: boolean }[] }).children.find((n) => n.id === id);

describe("opening a pinned entry", () => {
  it("opens it in a new tab in the Space's container, its bound tab, and shows the entry as open", async () => {
    const { pinned, browser, space, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");

    await pinned.open(docs);

    const tabs = [...browser.tabs.open.values()];
    expect(tabs).toEqual([expect.objectContaining({ url: "https://docs.example/", containerId: space.containerId })]);
    expect(browser.tabs.focused).toBe(tabs[0]!.id);
    expect(entry(await pinned.tree(), docs)).toMatchObject({ open: true });
  });

  it("focuses the bound tab when the entry is open, and opens no second tab", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    await pinned.open(docs);
    const [bound] = browser.tabs.open.keys();
    browser.tabs.add("https://other.example/", "firefox-default");
    browser.tabs.focused = undefined;

    await pinned.open(docs);

    expect(browser.tabs.open.size).toBe(2);
    expect(browser.tabs.focused).toBe(bound);
  });

  it("opens one tab when the entry is opened twice at once", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");

    await Promise.all([pinned.open(docs), pinned.open(docs)]);

    expect(browser.tabs.open.size).toBe(1);
  });

  it("opens an entry inside a folder of the Space", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const plan = add("Plan", "https://plan.example/", add("Projects"));

    await pinned.open(plan);

    expect([...browser.tabs.open.values()]).toEqual([expect.objectContaining({ url: "https://plan.example/" })]);
  });

  it("refuses an entry outside the active Space's folder, and opens nothing", async () => {
    const { pinned, browser, spaces, rootId, add } = await pinnedStarted();
    const home = await spaces.create({ name: "Home", color: "green" });
    const elsewhere = add("Recipes", "https://recipes.example/", home.folderId);
    const loose = add("Loose", "https://loose.example/", rootId);

    await expect(pinned.open(elsewhere)).rejects.toThrow();
    await expect(pinned.open(loose)).rejects.toThrow();
    expect(browser.tabs.open.size).toBe(0);
  });
});

describe("closing a bound tab", () => {
  it("keeps the entry and shows it as closed", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    await pinned.open(docs);
    const [bound] = browser.tabs.open.keys();

    browser.tabs.close(bound!);

    expect(browser.nodes.get(docs)).toMatchObject({ title: "Docs", url: "https://docs.example/" });
    await expect.poll(async () => entry(await pinned.tree(), docs)).toMatchObject({ open: false });
  });

  it("lets the entry open a new bound tab afterwards", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    await pinned.open(docs);
    browser.tabs.close([...browser.tabs.open.keys()][0]!);

    await pinned.open(docs);

    expect(browser.tabs.open.size).toBe(1);
    expect(entry(await pinned.tree(), docs)).toMatchObject({ open: true });
  });

  it("opens a new bound tab when the bound tab closed while the core did not hear it", async () => {
    const { pinned, browser, add } = await pinnedStarted();
    const docs = add("Docs", "https://docs.example/");
    await pinned.open(docs);
    browser.tabs.open.clear();

    await pinned.open(docs);

    expect(browser.tabs.open.size).toBe(1);
  });
});
