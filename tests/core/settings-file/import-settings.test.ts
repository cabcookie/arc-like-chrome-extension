import { afterEach, describe, expect, it, vi } from "vitest";
import { startCore } from "../../../src/core/core";
import { FakeAdapter } from "../fake-browser";

// ARC-114, choices 53 and 54: an import gives the settings the file's values
// at once, starts the clean-up period again, and sets the changed keys again.
async function exported(adapter: FakeAdapter, changes: Record<string, unknown>): Promise<string> {
  const { text } = (await adapter.send({ type: "exportSettings" })) as { text: string };
  return JSON.stringify({ ...JSON.parse(text), ...changes });
}

afterEach(() => vi.useRealTimers());

describe("importing the settings", () => {
  it("gives adoption, the clean-up period and the experimental switch the file's values at once", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const text = await exported(adapter, { settings: { adoptTabs: false }, cleanUp: "12h", experimental: true });

    await adapter.send({ type: "importSettings", text });

    await expect(adapter.send({ type: "adoptionSetting" })).resolves.toEqual({ on: false });
    await expect(adapter.send({ type: "cleanUpPeriod" })).resolves.toEqual({ period: "12h" });
    expect(core.experimental.switchedOn()).toBe(true);
  });

  it("starts the clean-up period again, a longer one too", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 11, 1, 9, 0));
    const adapter = new FakeAdapter();
    await startCore(adapter);
    await adapter.send({ type: "setCleanUpPeriod", period: "12h" });
    const text = await exported(adapter, { cleanUp: "7d" });
    vi.setSystemTime(new Date(2026, 11, 2, 9, 0));

    await adapter.send({ type: "importSettings", text });

    expect(adapter.browser.storage.get("cleanUp")).toEqual({
      version: 1,
      period: "7d",
      effectiveSince: new Date(2026, 11, 2, 9, 0).getTime(),
    });
  });

  it("collapses the folders the file names, and only those", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);
    await adapter.send({ type: "setFolderOpen", folderId: "folder-here", open: false });
    const text = await exported(adapter, { collapsedFolders: ["folder-there"] });

    await adapter.send({ type: "importSettings", text });

    expect(adapter.browser.storage.get("folders")).toEqual({ version: 1, collapsed: ["folder-there"] });
  });

  it("sets the keys the file names again, an empty one too", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);
    const text = await exported(adapter, { shortcuts: { "switch-space-2": "Alt+2", "open-command-bar": "" } });

    await adapter.send({ type: "importSettings", text });

    const { shortcuts } = adapter.browser;
    expect(shortcuts.get("switch-space-2")!.shortcut).toBe("Alt+2");
    expect(shortcuts.get("open-command-bar")!.shortcut).toBe("");
    expect(shortcuts.get("switch-space-1")!.shortcut).toBe("Ctrl+1");
  });

  it("says when it left out fields of a newer version, and imports the rest", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);
    const text = await exported(adapter, { experimental: true, sidebarWidth: 320, shortcuts: { "open-little-arc": "Alt+A" } });

    await expect(adapter.send({ type: "importSettings", text })).resolves.toEqual({ outcome: "imported", spaces: 1, leftOut: true });
    await expect(adapter.send({ type: "experimentalSetting" })).resolves.toEqual({ on: true });
  });

  it("changes no setting when the file is damaged", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);
    const text = await exported(adapter, { settings: { adoptTabs: false }, cleanUp: "never", shortcuts: { "switch-space-2": "Alt+2" } });

    await expect(adapter.send({ type: "importSettings", text })).resolves.toEqual({ outcome: "damaged" });
    await expect(adapter.send({ type: "adoptionSetting" })).resolves.toEqual({ on: true });
    expect(adapter.browser.shortcuts.get("switch-space-2")!.shortcut).toBe("Ctrl+2");
  });
});
