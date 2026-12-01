import { beforeEach, describe, expect, it, vi } from "vitest";

// The Firefox adapter's side of the command bar's popup (ARC-91), with the
// `browser` object replaced by mocks: the toolbar button's popup and tooltip,
// the key the user set in Manage Extension Shortcuts, and the platform.
const browser = vi.hoisted(() => ({
  action: { openPopup: vi.fn(), setTitle: vi.fn() },
  commands: { getAll: vi.fn(), onCommand: { addListener: vi.fn() }, onChanged: { addListener: vi.fn() } },
  runtime: { getPlatformInfo: vi.fn() },
  search: { query: vi.fn(), get: vi.fn() },
}));

vi.mock("wxt/browser", () => ({ browser }));

const { FirefoxAdapter } = await import("../../src/adapters/firefox/adapter");

beforeEach(() => vi.resetAllMocks());

describe("the Firefox adapter's command bar popup", () => {
  const { commandBar } = new FirefoxAdapter();

  it("opens the toolbar button's popup", async () => {
    browser.action.openPopup.mockResolvedValue(undefined);

    await commandBar.openPopup();

    expect(browser.action.openPopup).toHaveBeenCalledWith();
  });

  it("reads the command bar's key, and none when the user removed it", async () => {
    browser.commands.getAll.mockResolvedValue([
      { name: "copy-url", shortcut: "Alt+Shift+C" },
      { name: "open-command-bar", shortcut: "Ctrl+Shift+L" },
    ]);
    await expect(commandBar.shortcut()).resolves.toBe("Ctrl+Shift+L");

    browser.commands.getAll.mockResolvedValue([{ name: "open-command-bar", shortcut: "" }]);
    await expect(commandBar.shortcut()).resolves.toBeUndefined();
  });

  it("hears when the user changes the command bar's key, and only that key", () => {
    const listener = vi.fn();
    commandBar.onShortcutChange(listener);
    const changed = browser.commands.onChanged.addListener.mock.calls[0]![0] as (change: unknown) => void;

    changed({ name: "copy-url", newShortcut: "Alt+C", oldShortcut: "Alt+Shift+C" });
    changed({ name: "open-command-bar", newShortcut: "Ctrl+K", oldShortcut: "Ctrl+Shift+L" });

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it("sets the toolbar button's tooltip", async () => {
    await commandBar.setTooltip("Command bar (Ctrl+Shift+L)");

    expect(browser.action.setTitle).toHaveBeenCalledWith({ title: "Command bar (Ctrl+Shift+L)" });
  });

  it("knows a Mac", async () => {
    browser.runtime.getPlatformInfo.mockResolvedValue({ os: "mac", arch: "aarch64" });
    await expect(commandBar.mac()).resolves.toBe(true);

    browser.runtime.getPlatformInfo.mockResolvedValue({ os: "linux", arch: "x86-64" });
    await expect(commandBar.mac()).resolves.toBe(false);
  });
});

describe("the Firefox adapter's default search engine", () => {
  const { search } = new FirefoxAdapter();

  it("names the default engine", async () => {
    browser.search.get.mockResolvedValue([
      { name: "Google", isDefault: false },
      { name: "DuckDuckGo", isDefault: true },
    ]);

    await expect(search.defaultEngine()).resolves.toBe("DuckDuckGo");
  });

  it("names none when Firefox has no default engine", async () => {
    browser.search.get.mockResolvedValue([{ name: "Google", isDefault: false }]);

    await expect(search.defaultEngine()).resolves.toBeUndefined();
  });
});
