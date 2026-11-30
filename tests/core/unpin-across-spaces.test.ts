import { afterEach, describe, expect, it, vi } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, OTHER_BOOKMARKS, reportsTo } from "./fake-browser";

// Firefox's Remove across Spaces (ARC-74, choice 27 of docs/design/sidebar.md):
// once a page is pinned in several Spaces, the Edit bookmark panel's "Remove
// {count} bookmarks" removes the page's bookmark in every folder, one after
// the other. The core keeps every pinned entry such a burst took, open or
// closed, and one Undo brings them all back, each in its folder at its place.

afterEach(() => vi.useRealTimers());

const MAIL = "https://mail.example/";

/**
 * A started core with the Spaces Work (active), Home and Play. Each holds an
 * entry of MAIL among others: Work's is open as its bound tab, Home's and
 * Play's are closed, Play's inside a folder.
 */
async function withMailInThreeSpaces() {
  const adapter = new FakeAdapter();
  const { browser } = adapter;
  const core = await startCore(adapter);
  const work = await core.spaces.create({ name: "Work", color: "blue" });
  const home = await core.spaces.create({ name: "Home", color: "green" });
  const play = await core.spaces.create({ name: "Play", color: "red" });
  // The core starts with "Personal"; the test works in its own Spaces.
  await core.spaces.switchTo(work.id);
  // The switch opened a new tab in the empty Space (ARC-39); the test needs none.
  for (const id of [...browser.tabList.open.keys()]) browser.tabList.close(id);
  const notes = browser.add(work.folderId, "Notes", "https://notes.example/");
  const workMail = browser.add(work.folderId, "Mail", MAIL);
  const homeMail = browser.add(home.folderId, "Mail", MAIL);
  const news = browser.add(home.folderId, "News", "https://news.example/");
  const games = browser.add(play.folderId, "Games");
  const chess = browser.add(games, "Chess", "https://chess.example/");
  const playMail = browser.add(games, "Mail at play", MAIL);
  await core.pinned.open(workMail);
  const [tabId] = browser.tabs.open.keys();
  const sidebar = adapter.connectSidebar();
  return {
    adapter,
    browser,
    core,
    work,
    home,
    play,
    notes,
    workMail,
    homeMail,
    news,
    games,
    chess,
    playMail,
    tabId: tabId!,
    sidebar,
  };
}

/** Lets the core's queued work run. */
const settled = () => new Promise((done) => setTimeout(done, 0));

const unpinnedReports = (sidebar: Parameters<typeof reportsTo>[0]) =>
  reportsTo(sidebar).filter((r) => (r as { type: string }).type === "unpinned");

describe("a Remove across two Spaces", () => {
  it("reports one unpin, and Undo brings back the open and the closed entry, each at its place", async () => {
    const {
      adapter,
      browser,
      core,
      work,
      home,
      notes,
      workMail,
      homeMail,
      news,
      tabId,
      sidebar,
    } = await withMailInThreeSpaces();

    browser.removeTree(workMail);
    browser.removeTree(homeMail);
    await settled();

    expect(unpinnedReports(sidebar)).toEqual([
      {
        type: "unpinned",
        entryId: workMail,
        tabId,
        title: "Mail",
        undoUntil: expect.any(Number),
      },
    ]);
    const { entryId } = (await adapter.send({
      type: "undoUnpin",
      entryId: workMail,
    })) as { entryId: string };

    const [, workBack] = browser.children(work.folderId);
    const [homeBack] = browser.children(home.folderId);
    expect(browser.children(work.folderId).map((n) => n.id)).toEqual([
      notes,
      entryId,
    ]);
    expect(workBack).toMatchObject({ title: "Mail", url: MAIL });
    expect(browser.children(home.folderId).map((n) => n.id)).toEqual([
      homeBack!.id,
      news,
    ]);
    expect(homeBack).toMatchObject({ title: "Mail", url: MAIL });
    expect(core.pinned.isBoundTab(tabId)).toBe(true);
    expect(await core.pinned.tree()).toMatchObject({
      children: [{ id: notes }, { id: entryId, open: true }],
    });
  });

  it("keeps the closed entry when it is removed before the open one", async () => {
    const {
      browser,
      core,
      work,
      home,
      notes,
      workMail,
      homeMail,
      news,
      tabId,
      sidebar,
    } = await withMailInThreeSpaces();

    browser.removeTree(homeMail);
    browser.removeTree(workMail);
    await settled();

    const [report] = unpinnedReports(sidebar) as { entryId: string }[];
    expect(unpinnedReports(sidebar)).toHaveLength(1);
    await core.pinned.undoUnpin(report!.entryId);

    expect(browser.children(work.folderId).map((n) => n.url)).toEqual([
      "https://notes.example/",
      MAIL,
    ]);
    expect(browser.children(work.folderId)[0]!.id).toBe(notes);
    expect(browser.children(home.folderId).map((n) => n.url)).toEqual([
      MAIL,
      "https://news.example/",
    ]);
    expect(browser.children(home.folderId)[1]!.id).toBe(news);
    expect(core.pinned.isBoundTab(tabId)).toBe(true);
  });

  it("offers the undo when every entry it took was closed, and brings them back closed", async () => {
    const { browser, core, work, home, workMail, homeMail, tabId, sidebar } =
      await withMailInThreeSpaces();
    browser.tabs.close(tabId);
    await settled();

    browser.removeTree(homeMail);
    browser.removeTree(workMail);
    await settled();

    const reports = unpinnedReports(sidebar) as {
      entryId: string;
      title: string;
    }[];
    expect(reports).toEqual([
      expect.objectContaining({ entryId: homeMail, title: "Mail" }),
    ]);
    await core.pinned.undoUnpin(homeMail);

    expect(browser.children(work.folderId).map((n) => n.url)).toEqual([
      "https://notes.example/",
      MAIL,
    ]);
    expect(browser.children(home.folderId).map((n) => n.url)).toEqual([
      MAIL,
      "https://news.example/",
    ]);
    expect(await core.pinned.tree()).toMatchObject({
      children: [{ open: false }, { open: false }],
    });
  });
});

describe("a Remove across three Spaces", () => {
  it("brings back all three entries, the one inside a folder too, and binds only the open one", async () => {
    const {
      browser,
      core,
      work,
      home,
      games,
      chess,
      workMail,
      homeMail,
      playMail,
      tabId,
      sidebar,
    } = await withMailInThreeSpaces();

    browser.removeTree(playMail);
    browser.removeTree(workMail);
    browser.removeTree(homeMail);
    await settled();

    const reports = unpinnedReports(sidebar) as { entryId: string }[];
    expect(reports).toHaveLength(1);
    await core.pinned.undoUnpin(reports[0]!.entryId);

    expect(browser.children(work.folderId).map((n) => n.url)).toEqual([
      "https://notes.example/",
      MAIL,
    ]);
    expect(browser.children(home.folderId).map((n) => n.url)).toEqual([
      MAIL,
      "https://news.example/",
    ]);
    expect(browser.children(games).map((n) => n.id)[0]).toBe(chess);
    expect(browser.children(games)[1]).toMatchObject({
      title: "Mail at play",
      url: MAIL,
    });
    expect(core.pinned.isBoundTab(tabId)).toBe(true);
    expect(await core.pinned.tree()).toMatchObject({
      children: [{ open: false }, { open: true }],
    });
  });

  it("brings each entry back to its place when two of them share a folder", async () => {
    const { browser, core, home, homeMail, workMail, news, sidebar } =
      await withMailInThreeSpaces();
    const second = browser.add(home.folderId, "Mail again", MAIL);

    browser.removeTree(homeMail);
    browser.removeTree(second);
    browser.removeTree(workMail);
    await settled();

    const [report] = unpinnedReports(sidebar) as { entryId: string }[];
    await core.pinned.undoUnpin(report!.entryId);

    expect(browser.children(home.folderId).map((n) => n.title)).toEqual([
      "Mail",
      "News",
      "Mail again",
    ]);
    expect(browser.children(home.folderId)[1]!.id).toBe(news);
  });
});

describe("the undo of a Remove touches nothing else", () => {
  it("does not bring back a bookmark of the page outside the Spaces, nor one of another page", async () => {
    const { browser, core, home, workMail, homeMail, news, sidebar } =
      await withMailInThreeSpaces();
    const outside = browser.add(OTHER_BOOKMARKS, "Mail elsewhere", MAIL);

    browser.removeTree(outside);
    browser.removeTree(workMail);
    browser.removeTree(news);
    browser.removeTree(homeMail);
    await settled();

    const [report] = unpinnedReports(sidebar) as { entryId: string }[];
    await core.pinned.undoUnpin(report!.entryId);

    expect(
      browser.children(OTHER_BOOKMARKS).filter((n) => n.url === MAIL),
    ).toEqual([]);
    expect(browser.children(home.folderId).map((n) => n.url)).toEqual([MAIL]);
  });

  it("keeps a removal of the same page after the burst apart: it is a single unpin of a closed entry", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: 1_000_000 });
    const { browser, core, home, workMail, homeMail, sidebar } =
      await withMailInThreeSpaces();

    browser.removeTree(workMail);
    await settled();
    vi.setSystemTime(1_002_000);
    browser.removeTree(homeMail);
    await settled();

    expect(unpinnedReports(sidebar)).toHaveLength(1);
    await core.pinned.undoUnpin(workMail);
    expect(browser.children(home.folderId).map((n) => n.url)).toEqual([
      "https://news.example/",
    ]);
  });

  it("leaves a closed entry it brings back in its own Space, even while the active tab shows its page", async () => {
    const { browser, core, work, home, workMail, homeMail, tabId, sidebar } =
      await withMailInThreeSpaces();
    browser.tabs.close(tabId);
    const temporary = browser.tabs.add(MAIL, work.containerId);
    browser.tabs.activate(temporary.id);
    await settled();

    browser.removeTree(homeMail);
    browser.removeTree(workMail);
    await settled();
    const [report] = unpinnedReports(sidebar) as { entryId: string }[];
    await core.pinned.undoUnpin(report!.entryId);
    await settled();

    expect(browser.children(home.folderId).map((n) => n.url)).toEqual([
      MAIL,
      "https://news.example/",
    ]);
    expect(browser.children(work.folderId).map((n) => n.url)).toEqual([
      "https://notes.example/",
      MAIL,
    ]);
    expect(core.pinned.isBoundTab(temporary.id)).toBe(false);
  });
});
