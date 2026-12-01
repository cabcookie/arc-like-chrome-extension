import { describe, expect, it } from "vitest";
import { withSplitPair } from "./pinned-pairs-started";

// ARC-96, choice 45: a pinned pair has one name, the name of its folder after
// the sign "◫ " (choice 47). The sidebar renames it with renameSplitPair and
// never sees the sign; the two bookmarks keep their titles.
async function withPinnedPair({ flagAfter = true } = {}) {
  const started = await withSplitPair();
  const { adapter, leftTab } = started;
  const { pairId } = (await adapter.send({ type: "pinSplitPair", tabId: leftTab })) as { pairId: string };
  if (!flagAfter) await adapter.send({ type: "setExperimental", on: false });
  const rename = (name: string, id = pairId) => adapter.send({ type: "renameSplitPair", pairId: id, name });
  return { ...started, pairId, rename };
}

describe("renameSplitPair", () => {
  it("renames the pair's folder after the sign, and leaves both bookmarks' titles", async () => {
    const { browser, pairId, rename, pairIn } = await withPinnedPair();

    await rename("  Writing  ");

    expect(browser.nodes.get(pairId)?.title).toBe("◫ Writing");
    expect(browser.children(pairId).map((n) => n.title)).toEqual(["Docs", "Mail"]);
    expect((await pairIn(pairId)).folder.pair).toEqual({ name: "Writing" });
  });

  it("refuses an empty name", async () => {
    const { browser, pairId, rename } = await withPinnedPair();

    await expect(rename("   ")).rejects.toThrow();

    expect(browser.nodes.get(pairId)?.title).toBe("◫ Docs + Mail");
  });

  it("refuses a folder that is no pair", async () => {
    const { browser, space, rename } = await withPinnedPair();
    const folderId = browser.add(space.folderId, "Reading");

    await expect(rename("Pair", folderId)).rejects.toThrow();

    expect(browser.nodes.get(folderId)?.title).toBe("Reading");
  });

  it("is refused while the flag is off", async () => {
    const { browser, pairId, rename } = await withPinnedPair({ flagAfter: false });

    await expect(rename("Writing")).rejects.toThrow();

    expect(browser.nodes.get(pairId)?.title).toBe("◫ Docs + Mail");
  });
});
