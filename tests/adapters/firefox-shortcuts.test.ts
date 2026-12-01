import { beforeEach, describe, expect, it, vi } from "vitest";

// The Firefox adapter's side of the settings file (ARC-114, choice 53): the
// keys the user changed in Manage Extension Shortcuts, read with
// commands.getAll and set again with commands.update, and the build's
// version, with the `browser` object replaced by mocks.
const browser = vi.hoisted(() => ({
  commands: { getAll: vi.fn(), update: vi.fn(), onCommand: { addListener: vi.fn() } },
  runtime: { getManifest: vi.fn(), getPlatformInfo: vi.fn() },
}));

vi.mock("wxt/browser", () => ({ browser }));

const { FirefoxAdapter } = await import("../../src/adapters/firefox/adapter");

beforeEach(() => {
  vi.resetAllMocks();
  browser.runtime.getManifest.mockReturnValue({
    version: "0.4.1",
    commands: {
      "switch-space-1": { suggested_key: { default: "Ctrl+1", mac: "MacCtrl+1", windows: "Alt+1", linux: "Ctrl+1" } },
      "copy-url": { suggested_key: { default: "Alt+Shift+C" } },
      "open-command-bar": { suggested_key: { default: "Ctrl+Shift+L" } },
    },
  });
});

describe("the Firefox adapter's command keys", () => {
  const { commands } = new FirefoxAdapter();

  it("tells each command's key and whether it differs from the key the manifest suggests on this platform", async () => {
    browser.runtime.getPlatformInfo.mockResolvedValue({ os: "win" });
    browser.commands.getAll.mockResolvedValue([
      { name: "switch-space-1", shortcut: "Alt+1" },
      { name: "copy-url", shortcut: "Alt+Shift+K" },
      { name: "open-command-bar" },
    ]);

    await expect(commands.shortcuts()).resolves.toEqual([
      { name: "switch-space-1", shortcut: "Alt+1", changed: false },
      { name: "copy-url", shortcut: "Alt+Shift+K", changed: true },
      { name: "open-command-bar", shortcut: "", changed: true },
    ]);
  });

  it("compares with the default key on a platform the manifest names no key for", async () => {
    browser.runtime.getPlatformInfo.mockResolvedValue({ os: "openbsd" });
    browser.commands.getAll.mockResolvedValue([{ name: "switch-space-1", shortcut: "Ctrl+1" }]);

    await expect(commands.shortcuts()).resolves.toEqual([{ name: "switch-space-1", shortcut: "Ctrl+1", changed: false }]);
  });

  it("sets a command's key with commands.update", async () => {
    await commands.setShortcut("copy-url", "Alt+Shift+K");

    expect(browser.commands.update).toHaveBeenCalledWith({ name: "copy-url", shortcut: "Alt+Shift+K" });
  });
});

describe("the Firefox adapter's build", () => {
  it("names the manifest's version and the build's channel, development in a build without a release", () => {
    expect(new FirefoxAdapter().build).toEqual({ version: "0.4.1", channel: "development" });
  });
});
