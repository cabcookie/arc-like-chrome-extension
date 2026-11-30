import { beforeEach, describe, expect, it, vi } from "vitest";

// The Firefox adapter, with the `browser` object it calls replaced by mocks:
// these tests check that each adapter call becomes the right WebExtension call.
const browser = vi.hoisted(() => ({
  runtime: {
    onMessage: { addListener: vi.fn() },
    onInstalled: { addListener: vi.fn() },
    onStartup: { addListener: vi.fn() },
  },
  contextualIdentities: {
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    get: vi.fn(),
  },
  bookmarks: {
    getChildren: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    removeTree: vi.fn(),
    get: vi.fn(),
    getTree: vi.fn(),
    remove: vi.fn(),
  },
  storage: { local: { get: vi.fn(), set: vi.fn() }, session: { get: vi.fn(), set: vi.fn() } },
}));

vi.mock("wxt/browser", () => ({ browser }));

const { FirefoxAdapter } = await import("../../src/adapters/firefox/adapter");

beforeEach(() => vi.resetAllMocks());

describe("the Firefox adapter's containers", () => {
  const { containers } = new FirefoxAdapter();

  it("creates a container with the name, colour and icon and returns its cookieStoreId", async () => {
    browser.contextualIdentities.create.mockResolvedValue({ cookieStoreId: "firefox-container-7" });

    await expect(containers.create("Work", "blue", "fingerprint")).resolves.toBe("firefox-container-7");
    expect(browser.contextualIdentities.create).toHaveBeenCalledWith({
      name: "Work",
      color: "blue",
      icon: "fingerprint",
    });
  });

  it("updates and removes a container by its cookieStoreId", async () => {
    await containers.update("firefox-container-7", { name: "Office" });
    await containers.remove("firefox-container-7");

    expect(browser.contextualIdentities.update).toHaveBeenCalledWith("firefox-container-7", { name: "Office" });
    expect(browser.contextualIdentities.remove).toHaveBeenCalledWith("firefox-container-7");
  });

  it("tells whether a container exists", async () => {
    browser.contextualIdentities.get.mockResolvedValueOnce({ cookieStoreId: "firefox-container-7" });
    browser.contextualIdentities.get.mockRejectedValueOnce(new Error("Invalid contextual identity"));

    await expect(containers.exists("firefox-container-7")).resolves.toBe(true);
    await expect(containers.exists("firefox-container-8")).resolves.toBe(false);
  });
});

describe("the Firefox adapter's bookmarks", () => {
  const { bookmarks } = new FirefoxAdapter();

  it("names Firefox's Other Bookmarks folder", async () => {
    await expect(bookmarks.otherBookmarksId()).resolves.toBe("unfiled_____");
  });

  it("finds a folder by title among a folder's children, never a bookmark or separator", async () => {
    browser.bookmarks.getChildren.mockResolvedValue([
      { id: "a", title: "Spaces", type: "bookmark", url: "https://example.com/" },
      { id: "b", title: "Spaces", type: "separator" },
      { id: "c", title: "Spaces", type: "folder" },
    ]);

    await expect(bookmarks.findFolder("unfiled_____", "Spaces")).resolves.toBe("c");
    await expect(bookmarks.findFolder("unfiled_____", "Other")).resolves.toBeUndefined();
    expect(browser.bookmarks.getChildren).toHaveBeenCalledWith("unfiled_____");
  });

  it("creates, renames and removes a folder", async () => {
    browser.bookmarks.create.mockResolvedValue({ id: "f1" });

    await expect(bookmarks.createFolder("root", "Work")).resolves.toBe("f1");
    await bookmarks.renameFolder("f1", "Office");
    await bookmarks.removeFolderTree("f1");

    expect(browser.bookmarks.create).toHaveBeenCalledWith({ parentId: "root", title: "Work", type: "folder" });
    expect(browser.bookmarks.update).toHaveBeenCalledWith("f1", { title: "Office" });
    expect(browser.bookmarks.removeTree).toHaveBeenCalledWith("f1");
  });

  it("changes a bookmark's title, and its URL when one is given (ARC-72)", async () => {
    await bookmarks.updateBookmark("b1", { title: "Guide" });
    await bookmarks.updateBookmark("b1", { title: "Guide", url: "https://docs.example/v2" });

    expect(browser.bookmarks.update).toHaveBeenCalledWith("b1", { title: "Guide" });
    expect(browser.bookmarks.update).toHaveBeenCalledWith("b1", { title: "Guide", url: "https://docs.example/v2" });
  });

  it("tells whether a folder exists, and not a bookmark with that id", async () => {
    browser.bookmarks.get.mockResolvedValueOnce([{ id: "f1", type: "folder" }]);
    browser.bookmarks.get.mockResolvedValueOnce([{ id: "b1", type: "bookmark", url: "https://example.com/" }]);
    browser.bookmarks.get.mockRejectedValueOnce(new Error("Bookmark not found"));

    await expect(bookmarks.folderExists("f1")).resolves.toBe(true);
    await expect(bookmarks.folderExists("b1")).resolves.toBe(false);
    await expect(bookmarks.folderExists("gone")).resolves.toBe(false);
  });
});

describe("the Firefox adapter's whole bookmark tree (ARC-59)", () => {
  const { bookmarks } = new FirefoxAdapter();

  it("reads every folder, bookmark and separator below Firefox's root folder", async () => {
    browser.bookmarks.getTree.mockResolvedValue([
      {
        id: "root________",
        title: "",
        type: "folder",
        children: [
          {
            id: "unfiled_____",
            parentId: "root________",
            title: "Other Bookmarks",
            type: "folder",
            children: [
              { id: "b1", parentId: "unfiled_____", title: "Wiki", type: "bookmark", url: "https://wiki.example/" },
              { id: "s1", parentId: "unfiled_____", title: "", type: "separator" },
            ],
          },
        ],
      },
    ]);

    await expect(bookmarks.tree()).resolves.toEqual({
      id: "root________",
      parentId: undefined,
      title: "",
      kind: "folder",
      children: [
        {
          id: "unfiled_____",
          parentId: "root________",
          title: "Other Bookmarks",
          kind: "folder",
          children: [
            { id: "b1", parentId: "unfiled_____", title: "Wiki", kind: "bookmark", url: "https://wiki.example/" },
            { id: "s1", parentId: "unfiled_____", title: "", kind: "separator" },
          ],
        },
      ],
    });
  });

  it("removes one bookmark or empty folder with bookmarks.remove, never removeTree", async () => {
    await bookmarks.remove("b1");

    expect(browser.bookmarks.remove).toHaveBeenCalledWith("b1");
    expect(browser.bookmarks.removeTree).not.toHaveBeenCalled();
  });
});

describe("the Firefox adapter's storage", () => {
  const { storage } = new FirefoxAdapter();

  it("reads and writes one key of storage.local", async () => {
    browser.storage.local.get.mockResolvedValue({ spaces: { version: 1 } });

    await expect(storage.get("spaces")).resolves.toEqual({ version: 1 });
    await storage.set("spaces", { version: 1 });

    expect(browser.storage.local.get).toHaveBeenCalledWith("spaces");
    expect(browser.storage.local.set).toHaveBeenCalledWith({ spaces: { version: 1 } });
  });
});

describe("the Firefox adapter's session storage", () => {
  const { session } = new FirefoxAdapter();

  it("reads and writes one key of storage.session", async () => {
    browser.storage.session.get.mockResolvedValue({ running: true });

    await expect(session.get("running")).resolves.toBe(true);
    await session.set("running", true);

    expect(browser.storage.session.get).toHaveBeenCalledWith("running");
    expect(browser.storage.session.set).toHaveBeenCalledWith({ running: true });
    expect(browser.storage.local.set).not.toHaveBeenCalled();
  });
});

describe("the Firefox adapter's start report", () => {
  const reports = () => {
    const heard: string[] = [];
    new FirefoxAdapter().lifecycle.onStarted((report) => heard.push(report));
    const installed = browser.runtime.onInstalled.addListener.mock.calls[0]![0] as (details: { reason: string }) => void;
    const startup = browser.runtime.onStartup.addListener.mock.calls[0]![0] as () => void;
    return { heard, installed, startup };
  };

  it("reports an install, and an update or reload of the extension, from runtime.onInstalled", () => {
    const { heard, installed } = reports();
    installed({ reason: "install" });
    installed({ reason: "update" });

    expect(heard).toEqual(["installed", "updated"]);
  });

  it("reports a start of Firefox from runtime.onStartup, and from an update of Firefox", () => {
    const { heard, installed, startup } = reports();
    startup();
    installed({ reason: "browser_update" });

    expect(heard).toEqual(["browserStarted", "browserStarted"]);
  });

  it("reports nothing for an update of a shared module", () => {
    const { heard, installed } = reports();
    installed({ reason: "shared_module_update" });

    expect(heard).toEqual([]);
  });
});
