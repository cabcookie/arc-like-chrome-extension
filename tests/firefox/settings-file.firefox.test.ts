import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// ARC-114 in a real Firefox: the settings file is exported, the extension
// starts again with none of its storage, as after removing it and installing
// another version, while Firefox keeps the bookmarks and the containers; the
// import brings the Spaces back with their names, colours, order and
// containers. The fresh start already finds a Space for each folder in
// "Spaces" (ARC-115), with a new, empty container; the import gives each of
// them its old container back, and the Space keeps its own id (ARC-118).
let firefox: Firefox;
let page: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  page = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

interface Space {
  id: string;
  name: string;
  color: string;
  order: number;
  containerId: string;
  folderId: string;
}

interface StoredSpaces {
  activeSpaceId: string;
  spaces: Space[];
}

const storedSpaces = async () =>
  (await page.evaluate<{ spaces: StoredSpaces }>('browser.storage.local.get("spaces")')).spaces;

it("brings the Spaces back with their names, colours, order and containers", async () => {
  await firefox.sendToCore({ type: "createSpace", name: "Work", color: "purple" });
  const home = (await firefox.sendToCore({ type: "createSpace", name: "Home", color: "green" })) as Space;
  await firefox.sendToCore({ type: "moveSpace", spaceId: home.id, index: 0 });
  await firefox.sendToCore({ type: "switchSpace", spaceId: home.id });
  const before = await storedSpaces();
  const exported = (await firefox.sendToCore({ type: "exportSettings" })) as { text: string; spaces: number };
  expect(exported.spaces).toBe(3);

  await page.evaluate("browser.storage.local.clear().then(() => true)");
  await firefox.reloadExtension();
  page = await firefox.openSidebarPage();
  const fresh = await storedSpaces();
  expect(fresh.spaces.map((s) => s.name)).toEqual(["Personal", "Work", "Home"]);

  const result = await firefox.sendToCore({ type: "importSettings", text: exported.text });

  expect(result).toEqual({ outcome: "imported", spaces: 3, leftOut: false });
  const after = await storedSpaces();
  const ordered = (layout: StoredSpaces) =>
    [...layout.spaces].sort((a, b) => a.order - b.order).map(({ name, color, order, containerId, folderId }) => ({ name, color, order, containerId, folderId }));
  expect(ordered(after)).toEqual(ordered(before));
  expect(after.spaces.find((s) => s.id === after.activeSpaceId)).toMatchObject({
    folderId: home.folderId,
    containerId: home.containerId,
  });
  for (const space of after.spaces) {
    expect(await page.evaluate(`browser.contextualIdentities.get(${JSON.stringify(space.containerId)})`)).toMatchObject({
      name: space.name,
      color: space.color,
    });
  }
  // The containers the fresh start made held nothing: each went when its Space took its old one back.
  for (const space of fresh.spaces) {
    await expect(
      page.evaluate(`browser.contextualIdentities.get(${JSON.stringify(space.containerId)}).then(() => "there", () => "gone")`),
    ).resolves.toBe("gone");
  }
});
