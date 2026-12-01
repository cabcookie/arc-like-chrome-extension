// Builds the settings file (ARC-114, choice 53): the settings, the Spaces'
// layout, the collapsed folders and the keys the user changed, in the format
// this version writes. It leaves out what the new version makes again by
// itself (bindings, favicons, the command bar's key, split pairs that are not
// pinned) and the visited pages, which tell where the user went.

import { CURRENT_FORMAT, FILE_KIND } from "./data";
import type { SettingsFileParts } from "./parts";

/** The settings file, and what the options page says about it (frame 43). */
export interface ExportedSettings {
  /** `browse-like-with-arc-settings-{YYYY-MM-DD}.json`, with today's date. */
  fileName: string;
  /** How many Spaces it holds. */
  spaces: number;
  /** The file's text: JSON, two spaces to a level. */
  text: string;
}

const twoDigits = (n: number) => String(n).padStart(2, "0");

/** The file's name for a day, by the user's own clock. */
export const settingsFileName = (day: Date) =>
  `browse-like-with-arc-settings-${day.getFullYear()}-${twoDigits(day.getMonth() + 1)}-${twoDigits(day.getDate())}.json`;

export async function exportSettings(parts: SettingsFileParts): Promise<ExportedSettings> {
  const { adapter, spaces, adoption, cleanUpPeriod, experimental, folders } = parts;
  const { version, channel } = adapter.build;
  const layout = spaces.list();
  const shortcuts = Object.fromEntries(
    (await adapter.commands.shortcuts()).filter((key) => key.changed).map((key) => [key.name, key.shortcut]),
  );
  const file = {
    file: FILE_KIND,
    format: CURRENT_FORMAT,
    version,
    channel,
    settings: { adoptTabs: adoption.enabled() },
    cleanUp: cleanUpPeriod.period(),
    experimental: experimental.switchedOn(),
    activeSpaceId: spaces.active()?.id,
    spaces: layout,
    collapsedFolders: folders.list(),
    shortcuts,
  };
  return {
    fileName: settingsFileName(new Date()),
    spaces: layout.length,
    text: `${JSON.stringify(file, null, 2)}\n`,
  };
}
