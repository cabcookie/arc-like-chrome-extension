// The registry of experimental features (ARC-80, GENESIS.md requirement 13):
// every feature that ships behind a flag is listed here, with an id that core
// code asks with isOn(), and a name and one line on what it does that the
// options page shows (ARC-92). A feature leaves the list once it ships to everyone.

export interface ExperimentalFeature {
  /** Lowercase words joined by hyphens, unique in the list. */
  id: string;
  /** The feature's short name, in English, as the options page lists it. */
  name: string;
  /** One line in English on what the feature does. */
  description: string;
}

/** The command bar's feature id (ARC-79): the core records visited pages only while it is on. */
export const COMMAND_BAR_FEATURE = "command-bar";

export const EXPERIMENTAL_FEATURES: readonly ExperimentalFeature[] = [
  {
    id: COMMAND_BAR_FEATURE,
    name: "Command bar",
    description: "Search the active Space's pinned tabs, open tabs and visited pages from a command bar.",
  },
  {
    id: "temporary-tab-clean-up",
    name: "Temporary tab clean-up",
    description: "Closes temporary tabs you have not used for a set period, 7 days unless you choose another.",
  },
  // Requirement 5, step 1 (ARC-85).
  {
    id: "split-pairs",
    name: "Split pairs",
    description: "⌥-click opens a link next to the page, in a second window of the Space.",
  },
];
