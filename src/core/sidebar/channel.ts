// The sidebar panel's one way to the core (ARC-33): the browser adapter
// implements it, so the panel, like the core, never calls browser APIs itself.

import type { LinkCopiedReport } from "../copy-url/copy-url";
import type { ExperimentalChangedReport } from "../experimental/messages";
import type { OpenEntryRequest, PinnedReport, TakeBackEntryRequest, UndoUnpinRequest, UnpinnedReport } from "../messages";
import type { PinnedPairRequest } from "../split-pair/pinned-messages";
import type { OpenTemporaryTabRequest } from "../tabs/messages";
import type {
  CloseEntryTabRequest,
  CloseTemporaryTabRequest,
  CreateFolderRequest,
  DeleteFolderRequest,
  EditEntryRequest,
  FocusTemporaryTabRequest,
  MovePinnedRequest,
  NavigateTabRequest,
  PinTabRequest,
  ReloadTabRequest,
  RenameFolderRequest,
  SetFolderOpenRequest,
  SwitchSpaceRequest,
} from "./messages";
import type { ImportRequest } from "./import-messages";
import type { SpaceRequest } from "./space-messages";
import type { SidebarState } from "./state";

/** Every action the sidebar panel sends to the core. */
export type SidebarRequest =
  | OpenEntryRequest
  | TakeBackEntryRequest
  | UndoUnpinRequest
  | CloseEntryTabRequest
  | MovePinnedRequest
  | CreateFolderRequest
  | RenameFolderRequest
  | EditEntryRequest
  | PinTabRequest
  | DeleteFolderRequest
  | OpenTemporaryTabRequest
  | CloseTemporaryTabRequest
  | FocusTemporaryTabRequest
  | SwitchSpaceRequest
  | SetFolderOpenRequest
  | ReloadTabRequest
  | NavigateTabRequest
  | SpaceRequest
  | ImportRequest
  | PinnedPairRequest;

/** Every report the core sends the sidebar panel, over the port that carries its state. */
export type SidebarReport = PinnedReport | UnpinnedReport | LinkCopiedReport | ExperimentalChangedReport;

/** Hands a report from the core to the sidebar panels that are open. */
export type Report = (report: SidebarReport) => void;

export interface SidebarChannel {
  /** The id of the window the panel is in: each window has its own sidebar. */
  windowId(): Promise<number>;
  /**
   * Registers the listener for the core's state, which comes as soon as the
   * panel connects and again after every change.
   */
  onState(listener: (state: SidebarState) => void): void;
  /**
   * Registers a listener for the core's reports, which come over the same
   * connection as the state, only while the panel is open.
   */
  onReport(listener: Report): void;
  /** Sends an action to the core and returns its answer. */
  send(request: SidebarRequest): Promise<unknown>;
  /** Puts text on the clipboard. */
  copy(text: string): Promise<void>;
}
