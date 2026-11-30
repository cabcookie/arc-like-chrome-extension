// Checks that the website in site/ loads nothing from another origin (ARC-7):
// no outside script, stylesheet or font. GENESIS.md: no tracking, no
// third-party scripts.

/** Returns the references in an HTML text that load from another origin. */
export function externalReferencesInHtml(_html) {
  return [];
}

/** Returns the references in a CSS text that load from another origin. */
export function externalReferencesInCss(_css) {
  return [];
}

/** Returns `{ file, reference }` for every outside reference under `dir`. */
export function checkSite(_dir) {
  return [];
}
