import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readSettingsFile } from "../../../src/core/settings-file/read";

// ARC-114, choice 55: every version reads every older settings file and what
// it knows of a newer one; a newer format or a damaged file is refused whole.
const sample = (format: number) => readFileSync(new URL(`./format-${format}.json`, import.meta.url), "utf8");

/** The commands this version has, whose keys a file may set. */
const COMMANDS = ["switch-space-1", "switch-space-2", "copy-url", "open-command-bar"];

const formatOne = () => JSON.parse(sample(1)) as Record<string, unknown>;
const read = (file: unknown) => readSettingsFile(JSON.stringify(file), COMMANDS);

describe("reading a settings file of format 1", () => {
  it("reads the sample file in full, its Spaces in their order", () => {
    expect(readSettingsFile(sample(1), COMMANDS)).toEqual({
      outcome: "read",
      leftOut: false,
      data: {
        adoptTabs: false,
        cleanUp: "24h",
        experimental: true,
        activeSpaceId: "space-work",
        spaces: [
          { id: "space-work", name: "Work", color: "purple", order: 0, containerId: "firefox-container-3", folderId: "folder-work" },
          { id: "space-home", name: "Home", color: "green", order: 1, containerId: "firefox-container-7", folderId: "folder-home" },
        ],
        collapsedFolders: ["folder-archive"],
        shortcuts: { "switch-space-1": "Alt+1", "copy-url": "" },
      },
    });
  });

  it("leaves out fields it does not know, at the top, in the settings and in a Space, and says so", () => {
    const file = formatOne();
    file.sidebarWidth = 300;
    (file.settings as Record<string, unknown>).newSetting = true;
    (file.spaces as Record<string, unknown>[])[0]!.icon = "fruit";

    const reading = read(file);

    const full = readSettingsFile(sample(1), COMMANDS);
    expect(reading).toEqual({ ...full, leftOut: true });
  });

  it("leaves out the key of a command this version does not have, and says so", () => {
    const file = formatOne();
    file.shortcuts = { "switch-space-1": "Alt+1", "open-little-arc": "Alt+Shift+A" };

    const reading = read(file);

    expect(reading).toMatchObject({ outcome: "read", leftOut: true, data: { shortcuts: { "switch-space-1": "Alt+1" } } });
  });
});

describe("refusing a settings file", () => {
  it("refuses a file of a newer format", () => {
    expect(read({ ...formatOne(), format: 2 })).toEqual({ outcome: "newer" });
  });

  it.each([
    ["no JSON", "{ this is not"],
    ["JSON that is no object", "[1, 2]"],
    ["no settings file of this extension", JSON.stringify({ format: 1, spaces: [] })],
    ["a format that is no whole number", JSON.stringify({ ...formatOne(), format: 1.5 })],
    ["a format below 1", JSON.stringify({ ...formatOne(), format: 0 })],
  ])("refuses %s as damaged", (_, text) => {
    expect(readSettingsFile(text, COMMANDS)).toEqual({ outcome: "damaged" });
  });

  const space = (changes: Record<string, unknown>) => {
    const file = formatOne();
    Object.assign((file.spaces as Record<string, unknown>[])[0]!, changes);
    return file;
  };

  it.each([
    ["a colour Firefox does not have", space({ color: "gold" })],
    ["a Space without a name", space({ name: "" })],
    ["a Space whose order is no number", space({ order: "1" })],
    ["a Space without a folder", space({ folderId: undefined })],
    ["a Space without a container", space({ containerId: 7 })],
    ["two Spaces with one id", space({ id: "space-work" })],
    ["two Spaces with one folder", space({ folderId: "folder-work" })],
    ["two Spaces with one container", space({ containerId: "firefox-container-3" })],
    ["no Spaces", { ...formatOne(), spaces: [] }],
    ["Spaces that are no list", { ...formatOne(), spaces: {} }],
    ["an active Space the file does not hold", { ...formatOne(), activeSpaceId: "space-gone" }],
    ["a clean-up period no setting takes", { ...formatOne(), cleanUp: "3d" }],
    ["an experimental switch that is no boolean", { ...formatOne(), experimental: "on" }],
    ["an adoption setting that is no boolean", { ...formatOne(), settings: { adoptTabs: 1 } }],
    ["no settings", { ...formatOne(), settings: undefined }],
    ["collapsed folders that are no ids", { ...formatOne(), collapsedFolders: [1] }],
    ["a key Firefox does not take", { ...formatOne(), shortcuts: { "switch-space-1": "Hyper+Q" } }],
    ["keys that are no strings", { ...formatOne(), shortcuts: { "switch-space-1": 1 } }],
    ["no version", { ...formatOne(), version: undefined }],
    ["no channel", { ...formatOne(), channel: 3 }],
  ])("refuses a file with %s as damaged", (_, file) => {
    expect(read(file)).toEqual({ outcome: "damaged" });
  });
});
