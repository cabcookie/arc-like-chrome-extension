import { beforeEach, describe, expect, it, vi } from "vitest";

// The Firefox adapter, with the `browser` object it calls replaced by mocks:
// these tests check that each adapter call becomes the right WebExtension call.
const browser = vi.hoisted(() => ({
  runtime: { onMessage: { addListener: vi.fn() } },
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
  },
  storage: { local: { get: vi.fn(), set: vi.fn() } },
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

  it("tells whether a folder exists, and not a bookmark with that id", async () => {
    browser.bookmarks.get.mockResolvedValueOnce([{ id: "f1", type: "folder" }]);
    browser.bookmarks.get.mockResolvedValueOnce([{ id: "b1", type: "bookmark", url: "https://example.com/" }]);
    browser.bookmarks.get.mockRejectedValueOnce(new Error("Bookmark not found"));

    await expect(bookmarks.folderExists("f1")).resolves.toBe(true);
    await expect(bookmarks.folderExists("b1")).resolves.toBe(false);
    await expect(bookmarks.folderExists("gone")).resolves.toBe(false);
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
