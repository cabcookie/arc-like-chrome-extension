// The reader of format 1, the first format (ARC-114). It never changes once a
// newer format comes: a newer version reads its old files with it.
//
// Every field is required and checked; a value no setting takes makes the
// whole file damaged. A field it does not know, such as a beta's new setting,
// is left out, and the reading says so (choice 55).

import { SPACE_COLORS } from "../adapter";
import type { Space } from "../spaces/stored";
import { isCleanUpPeriod } from "../tabs/clean-up-period";
import type { FileReading, SettingsData } from "./data";
import { isShortcut } from "./shortcut";

const TOP_FIELDS = [
  "file",
  "format",
  "version",
  "channel",
  "settings",
  "cleanUp",
  "experimental",
  "activeSpaceId",
  "spaces",
  "collapsedFolders",
  "shortcuts",
];
const SETTINGS_FIELDS = ["adoptTabs"];
const SPACE_FIELDS = ["id", "name", "color", "order", "containerId", "folderId"];

/** Thrown inside the reader for a value no setting takes. */
class Damaged extends Error {}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isText = (value: unknown): value is string => typeof value === "string" && value.length > 0;

function check<T>(value: unknown, test: (value: unknown) => value is T): T {
  if (!test(value)) throw new Damaged();
  return value;
}

const isBoolean = (value: unknown): value is boolean => typeof value === "boolean";
const isOrder = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isColor = (value: unknown): value is Space["color"] => (SPACE_COLORS as readonly unknown[]).includes(value);

/** Whether the object has a field the list does not name. */
const hasUnknown = (value: Record<string, unknown>, known: readonly string[]) =>
  Object.keys(value).some((key) => !known.includes(key));

function readSpace(value: unknown): Space {
  const space = check(value, isRecord);
  return {
    id: check(space.id, isText),
    name: check(space.name, isText),
    color: check(space.color, isColor),
    order: check(space.order, isOrder),
    containerId: check(space.containerId, isText),
    folderId: check(space.folderId, isText),
  };
}

function readSpaces(value: unknown): Space[] {
  if (!Array.isArray(value) || value.length === 0) throw new Damaged();
  const spaces = value.map(readSpace).sort((a, b) => a.order - b.order);
  for (const field of ["id", "folderId", "containerId"] as const) {
    if (new Set(spaces.map((space) => space[field])).size !== spaces.length) throw new Damaged();
  }
  return spaces.map((space, order) => ({ ...space, order }));
}

function readShortcuts(value: unknown, commands: readonly string[]): { shortcuts: Record<string, string>; leftOut: boolean } {
  const shortcuts: Record<string, string> = {};
  let leftOut = false;
  for (const [name, shortcut] of Object.entries(check(value, isRecord))) {
    const key = check(shortcut, isShortcut);
    if (commands.includes(name)) shortcuts[name] = key;
    else leftOut = true;
  }
  return { shortcuts, leftOut };
}

export function readFormat1(file: Record<string, unknown>, commands: readonly string[]): FileReading {
  try {
    check(file.version, isText);
    check(file.channel, isText);
    const settings = check(file.settings, isRecord);
    const spaces = readSpaces(file.spaces);
    const activeSpaceId = check(file.activeSpaceId, isText);
    if (!spaces.some((space) => space.id === activeSpaceId)) throw new Damaged();
    const collapsed = file.collapsedFolders;
    if (!Array.isArray(collapsed) || !collapsed.every(isText)) throw new Damaged();
    const { shortcuts, leftOut: keysLeftOut } = readShortcuts(file.shortcuts, commands);
    const data: SettingsData = {
      adoptTabs: check(settings.adoptTabs, isBoolean),
      cleanUp: check(file.cleanUp, isCleanUpPeriod),
      experimental: check(file.experimental, isBoolean),
      activeSpaceId,
      spaces,
      collapsedFolders: [...collapsed],
      shortcuts,
    };
    const leftOut =
      keysLeftOut ||
      hasUnknown(file, TOP_FIELDS) ||
      hasUnknown(settings, SETTINGS_FIELDS) ||
      (file.spaces as Record<string, unknown>[]).some((space) => hasUnknown(space, SPACE_FIELDS));
    return { outcome: "read", data, leftOut };
  } catch (error) {
    if (error instanceof Damaged) return { outcome: "damaged" };
    throw error;
  }
}
