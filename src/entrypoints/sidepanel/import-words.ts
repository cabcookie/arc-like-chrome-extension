// The words of the import card and its undo bar (ARC-59, frames 15 and 16 of
// the mock-up approved in ARC-55; the "Every word" table in docs/design/sidebar.md).

/** The line under the card's heading. */
export const importLine = (space: string): string =>
  `Its bookmarks are copied into “${space}”. The folder stays where it is.`;

/** After each folder's name in the list: "1 bookmark" in the singular. */
export const bookmarkCount = (count: number): string => (count === 1 ? "1 bookmark" : `${count} bookmarks`);

/** The undo bar's text after an import: "1 bookmark imported" in the singular. */
export const importedWords = (count: number): string => `${bookmarkCount(count)} imported`;
