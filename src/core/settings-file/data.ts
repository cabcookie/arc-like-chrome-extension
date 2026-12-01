// The settings file (ARC-114, choice 53): what it holds once read, whatever
// format it came in, and what reading it gives.

import type { CleanUpPeriod } from "../tabs/clean-up-period";
import type { Space } from "../spaces/stored";

/** What every settings file names first, so a file of another kind is refused. */
export const FILE_KIND = "browse-like-with-arc-settings";

/**
 * The format this version writes. It changes only when a field changes its
 * meaning, so that an older version would misread the file; a new field
 * leaves it as it is (choice 55).
 */
export const CURRENT_FORMAT = 1;

/** A settings file's content, as this version uses it. */
export interface SettingsData {
  /** Whether tabs that open outside every Space are adopted by the active Space. */
  adoptTabs: boolean;
  cleanUp: CleanUpPeriod;
  /** The switch "Experimental features". */
  experimental: boolean;
  /** The Spaces in their order, the first at order 0. */
  spaces: Space[];
  /** One of the Spaces' ids. */
  activeSpaceId: string;
  /** The ids of the folders the user collapsed in the sidebar. */
  collapsedFolders: string[];
  /** The keys the user changed, by command name; an empty key is a key the user removed. */
  shortcuts: Record<string, string>;
}

/**
 * What reading a file gives: its content, and whether fields this version
 * does not know were left out; or a refusal, of a damaged file or of one of a
 * newer format.
 */
export type FileReading =
  | { outcome: "read"; data: SettingsData; leftOut: boolean }
  | { outcome: "damaged" }
  | { outcome: "newer" };
