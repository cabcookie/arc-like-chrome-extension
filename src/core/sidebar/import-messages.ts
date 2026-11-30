// The messages the sidebar sends to import a bookmark folder into a Space
// (ARC-59, frames 14 to 16 of the mock-up approved in ARC-55).

import { ofType } from "../messages";

/** Asks for the folders the import card lists; the answer is an ImportFolder[]. */
export type ImportableFoldersRequest = { type: "importableFolders" };

/**
 * Asks the core to copy a folder's bookmarks and subfolders to the end of a
 * Space's pinned tabs; the answer is an ImportFolderAnswer.
 */
export type ImportFolderRequest = { type: "importFolder"; spaceId: string; folderId: string };

/** What an import answers: its id for the undo, how many bookmarks it copied, and the undo's end. */
export type ImportFolderAnswer = { importId: string; count: number; undoUntil: number };

/** Asks the core to delete the copies an import made, within 5 seconds. */
export type UndoImportRequest = { type: "undoImport"; importId: string };

export type ImportRequest = ImportableFoldersRequest | ImportFolderRequest | UndoImportRequest;

export function isImportableFoldersRequest(message: unknown): message is ImportableFoldersRequest {
  return ofType(message, "importableFolders");
}

export function isImportFolderRequest(message: unknown): message is ImportFolderRequest {
  return ofType(message, "importFolder") && typeof message.spaceId === "string" && typeof message.folderId === "string";
}

export function isUndoImportRequest(message: unknown): message is UndoImportRequest {
  return ofType(message, "undoImport") && typeof message.importId === "string";
}
