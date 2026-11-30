// The messages the sidebar panel sends to show the core's state and act on it
// (ARC-33). The sidebar keeps no state of its own: it shows what the core
// sends and sends these back.

import { ofType } from "../messages";

/** Asks for everything the sidebar shows; the answer is a SidebarState. */
export type SidebarStateRequest = { type: "sidebarState" };

/** Asks the core to make another Space the active one. */
export type SwitchSpaceRequest = { type: "switchSpace"; spaceId: string };

/** Asks the core to remember a folder as expanded (open) or collapsed. */
export type SetFolderOpenRequest = { type: "setFolderOpen"; folderId: string; open: boolean };

export function isSidebarStateRequest(message: unknown): message is SidebarStateRequest {
  return ofType(message, "sidebarState");
}

export function isSwitchSpaceRequest(message: unknown): message is SwitchSpaceRequest {
  return ofType(message, "switchSpace") && typeof message.spaceId === "string";
}

export function isSetFolderOpenRequest(message: unknown): message is SetFolderOpenRequest {
  return (
    ofType(message, "setFolderOpen") &&
    typeof message.folderId === "string" &&
    typeof message.open === "boolean"
  );
}
