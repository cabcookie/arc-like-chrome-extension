// The import of a bookmark folder while the user picks it (ARC-59): which
// card is open, for which Space, with the folders the core listed. This is
// the panel's passing state only; the import itself is a request to the core.

import type { ImportFolder } from "../../core/pinned/import";
import type { ImportFolderAnswer, ImportRequest } from "../../core/sidebar/import-messages";
import type { SidebarSpace } from "../../core/sidebar/state";

const isAnswer = (answer: unknown): answer is ImportFolderAnswer =>
  typeof answer === "object" &&
  answer !== null &&
  typeof (answer as ImportFolderAnswer).importId === "string" &&
  typeof (answer as ImportFolderAnswer).count === "number" &&
  typeof (answer as ImportFolderAnswer).undoUntil === "number";

export class FolderImport {
  /** The open card: the Space it copies into, and the folders it lists. */
  card: { space: SidebarSpace; folders: ImportFolder[] } | undefined = $state.raw();

  constructor(
    private readonly send: (request: ImportRequest) => Promise<unknown>,
    /** Hears of a finished import, to offer its undo. */
    private readonly imported: (answer: ImportFolderAnswer) => void,
  ) {}

  /** Import bookmark folder… in the Space menu: asks the core for the folders, then opens the card. */
  async start(space: SidebarSpace): Promise<void> {
    const folders = await this.send({ type: "importableFolders" });
    if (Array.isArray(folders)) this.card = { space, folders: folders as ImportFolder[] };
  }

  /** Import, or Enter: the card closes, and the core copies the folder into the card's Space. */
  async run(folderId: string): Promise<void> {
    const space = this.card?.space;
    this.card = undefined;
    if (!space) return;
    const answer = await this.send({ type: "importFolder", spaceId: space.id, folderId });
    if (isAnswer(answer)) this.imported(answer);
  }

  cancel(): void {
    this.card = undefined;
  }
}
