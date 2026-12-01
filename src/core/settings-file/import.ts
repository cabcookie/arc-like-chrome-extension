// Imports a settings file (ARC-114, choices 54 and 55): reads and checks the
// whole file, and plans its Spaces, before it writes anything, so an import
// never stops halfway. Then the Spaces, the settings and the keys take the
// file's values at once.

import { readSettingsFile } from "./read";
import { applySpaces, planSpaces } from "./import-spaces";
import type { SettingsFileParts } from "./parts";

/**
 * What the options page says after an import: how many Spaces came with the
 * settings and whether fields of a newer version were left out (frames 44
 * and 45), or why nothing changed (frames 46 and 47).
 */
export type ImportResult =
  | { outcome: "imported"; spaces: number; leftOut: boolean }
  | { outcome: "damaged" }
  | { outcome: "newer" };

export async function importSettings(parts: SettingsFileParts, text: string): Promise<ImportResult> {
  const { adapter, spaces, adoption, cleanUpPeriod, experimental, folders } = parts;
  const commands = (await adapter.commands.shortcuts()).map((command) => command.name);
  const reading = readSettingsFile(text, commands);
  if (reading.outcome !== "read") return reading;
  const { data, leftOut } = reading;
  const plan = await planSpaces(adapter, spaces, data.spaces, data.activeSpaceId);
  await applySpaces(adapter, spaces, plan);
  await adoption.setEnabled(data.adoptTabs);
  await cleanUpPeriod.startAgain(data.cleanUp);
  await experimental.setSwitch(data.experimental);
  await folders.replace(data.collapsedFolders);
  for (const [name, shortcut] of Object.entries(data.shortcuts)) await adapter.commands.setShortcut(name, shortcut);
  return { outcome: "imported", spaces: data.spaces.length, leftOut };
}
