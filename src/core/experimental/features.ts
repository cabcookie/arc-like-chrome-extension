// The registry of experimental features (ARC-80, GENESIS.md requirement 13):
// every feature that ships behind a flag is listed here, with an id that core
// code asks with isOn(), and one line on what it does that the options page
// shows. A feature leaves the list once it ships to everyone.

export interface ExperimentalFeature {
  /** Lowercase words joined by hyphens, unique in the list. */
  id: string;
  /** One line in English on what the feature does. */
  description: string;
}

export const EXPERIMENTAL_FEATURES: readonly ExperimentalFeature[] = [
  // Requirement 5, step 1 (ARC-85).
  { id: "split-pairs", description: "⌥-click opens a link next to the page, in a second window of the Space." },
];
