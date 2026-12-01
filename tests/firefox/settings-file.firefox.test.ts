import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// ARC-114 in a real Firefox: the settings file is exported, the extension
// starts again with none of its storage, as after removing it and installing
// another version, while Firefox keeps the bookmarks and the containers; the
// import brings the Spaces back with their names, colours, order and
// containers.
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
  expect(fresh.spaces.map((s) => s.name)).toEqual(["Personal"]);

  const result = await firefox.sendToCore({ type: "importSettings", text: exported.text });

  expect(result).toEqual({ outcome: "imported", spaces: 3, leftOut: false });
  const after = await storedSpaces();
  const ordered = (layout: StoredSpaces) => [...layout.spaces].sort((a, b) => a.order - b.order);
  expect(ordered(after)).toEqual(ordered(before));
  expect(after.activeSpaceId).toBe(home.id);
  for (const space of after.spaces) {
    expect(await page.evaluate(`browser.contextualIdentities.get(${JSON.stringify(space.containerId)})`)).toMatchObject({
      name: space.name,
      color: space.color,
    });
  }
  // The Space "Personal" that the fresh start made held nothing: it went with its container.
  const freshPersonal = fresh.spaces[0]!;
  await expect(
    page.evaluate(`browser.contextualIdentities.get(${JSON.stringify(freshPersonal.containerId)}).then(() => "there", () => "gone")`),
  ).resolves.toBe("gone");
});
