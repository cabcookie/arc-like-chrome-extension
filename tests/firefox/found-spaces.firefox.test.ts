import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// ARC-115, choice 56 of ARC-112: a profile whose folder "Spaces" holds two
// folders with bookmarks, as an earlier version left them, and no stored
// Spaces, as after removing that version and installing another, starts with
// two Spaces whose pinned tabs are those bookmarks. The test removes the
// extension, which deletes its storage.local, leaves the two folders in
// "Spaces" while no extension runs, and installs the extension again.
let firefox: Firefox;

beforeAll(async () => {
  // The add-on keeps its address after the removal, so the harness reaches its pages again.
  firefox = await startFirefox({ preferences: { "extensions.webextensions.keepUuidOnUninstall": true } });
});

afterAll(() => firefox?.close());

interface Entry {
  kind: string;
  title: string;
  url?: string;
}
interface State {
  spaces: { id: string; name: string; color: string }[];
  activeSpaceId: string;
  pinned: { children: Entry[] };
}

/** Leaves only the folders Work and Home in "Spaces", each with one bookmark, while no extension runs. */
const leaveFoldersBehind = () =>
  firefox.runPrivileged(`(async () => {
    const { PlacesUtils } = ChromeUtils.importESModule("resource://gre/modules/PlacesUtils.sys.mjs");
    const other = await PlacesUtils.promiseBookmarksTree(PlacesUtils.bookmarks.unfiledGuid);
    const root = other.children.find((n) => n.title === "Spaces" && n.type === PlacesUtils.TYPE_X_MOZ_PLACE_CONTAINER);
    for (const folder of root.children ?? []) await PlacesUtils.bookmarks.remove(folder.guid);
    for (const [name, url] of [["Work", "https://example.com/work"], ["Home", "https://example.com/home"]]) {
      await PlacesUtils.bookmarks.insertTree({
        guid: root.guid,
        children: [{ title: name, type: PlacesUtils.bookmarks.TYPE_FOLDER, children: [{ title: name + " page", url }] }],
      });
    }
    return true;
  })()`);

const pinnedOf = (state: State) => state.pinned.children.map(({ kind, title, url }) => ({ kind, title, url }));

it("starts with a Space for each folder in \"Spaces\", whose pinned tabs are its bookmarks", async () => {
  await firefox.sendToCore({ type: "sidebarState" });

  await firefox.reinstallExtension(() => leaveFoldersBehind().then(() => undefined));

  const first = (await firefox.sendToCore({ type: "sidebarState" })) as State;
  expect(first.spaces.map(({ name, color }) => ({ name, color }))).toEqual([
    { name: "Work", color: "blue" },
    { name: "Home", color: "turquoise" },
  ]);
  expect(first.activeSpaceId).toBe(first.spaces[0]!.id);
  expect(pinnedOf(first)).toEqual([{ kind: "entry", title: "Work page", url: "https://example.com/work" }]);

  await firefox.sendToCore({ type: "switchSpace", spaceId: first.spaces[1]!.id });
  const second = (await firefox.sendToCore({ type: "sidebarState" })) as State;
  expect(pinnedOf(second)).toEqual([{ kind: "entry", title: "Home page", url: "https://example.com/home" }]);
});
