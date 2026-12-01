import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startCore } from "../../../src/core/core";
import { FakeAdapter } from "../fake-browser";

// ARC-114, choice 53: the core builds the settings file with the settings,
// the Spaces' layout, the collapsed folders and the keys the user changed.
interface Exported {
  fileName: string;
  spaces: number;
  text: string;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 1, 9, 30));
});

afterEach(() => vi.useRealTimers());

describe("exporting the settings", () => {
  it("names the file after the day, and counts the Spaces", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);
    await adapter.send({ type: "createSpace", name: "Work", color: "purple" });

    const exported = (await adapter.send({ type: "exportSettings" })) as Exported;

    expect(exported).toMatchObject({ fileName: "browse-like-with-arc-settings-2026-12-01.json", spaces: 2 });
  });

  it("holds the settings, the Spaces' layout, the collapsed folders and the changed keys, and the version that wrote it", async () => {
    const adapter = new FakeAdapter();
    adapter.browser.build = { version: "0.3.0", channel: "beta" };
    const core = await startCore(adapter);
    const personal = core.spaces.active()!;
    const work = (await adapter.send({ type: "createSpace", name: "Work", color: "purple" })) as { id: string };
    await adapter.send({ type: "switchSpace", spaceId: work.id });
    await adapter.send({ type: "setAdoption", on: false });
    await adapter.send({ type: "setCleanUpPeriod", period: "24h" });
    await adapter.send({ type: "setExperimental", on: true });
    await adapter.send({ type: "setFolderOpen", folderId: "folder-archive", open: false });
    adapter.browser.shortcuts.get("switch-space-1")!.shortcut = "Alt+1";
    adapter.browser.shortcuts.get("copy-url")!.shortcut = "";

    const exported = (await adapter.send({ type: "exportSettings" })) as Exported;

    const [, workSpace] = core.spaces.list();
    expect(JSON.parse(exported.text)).toEqual({
      file: "browse-like-with-arc-settings",
      format: 1,
      version: "0.3.0",
      channel: "beta",
      settings: { adoptTabs: false },
      cleanUp: "24h",
      experimental: true,
      activeSpaceId: work.id,
      spaces: [personal, workSpace],
      collapsedFolders: ["folder-archive"],
      shortcuts: { "switch-space-1": "Alt+1", "copy-url": "" },
    });
  });

  it("leaves out the visited pages, the bindings, the favicons and the command bar's key", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const { storage } = adapter.browser;
    storage.set(`visited:${core.spaces.active()!.id}`, { version: 1, pages: [{ url: "https://secret.example/" }] });
    storage.set("bindings", { version: 1, bindings: [{ url: "https://bound.example/" }] });
    storage.set("favicons", { version: 1, icons: { bm1: "data:image/png;base64,AAAA" } });
    storage.set("commandBarKey", { version: 1, shortcut: "Ctrl+Shift+L" });

    const { text } = (await adapter.send({ type: "exportSettings" })) as Exported;

    for (const left of ["secret.example", "bound.example", "data:image", "Ctrl+Shift+L", "visited", "bindings", "favicons"]) {
      expect(text).not.toContain(left);
    }
  });

  it("is JSON that a person can read, one field to a line", async () => {
    const adapter = new FakeAdapter();
    await startCore(adapter);

    const { text } = (await adapter.send({ type: "exportSettings" })) as Exported;

    expect(text).toBe(`${JSON.stringify(JSON.parse(text), null, 2)}\n`);
  });
});
