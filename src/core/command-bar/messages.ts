// What the command bar asks the core before it searches (ARC-91).

import { ofType } from "../messages";

/** Asks what the bar shows; the answer is a CommandBarState. */
export type CommandBarStateRequest = { type: "commandBarState" };

export interface CommandBarState {
  /** Whether the experimental feature "command-bar" is on; while it is off, the bar searches nothing. */
  on: boolean;
  /** The active Space's name, which the empty field and the line for no match name. */
  space: string | undefined;
  /** The name of the browser's default search engine, which the last line names. */
  engine: string | undefined;
}

export function isCommandBarStateRequest(message: unknown): message is CommandBarStateRequest {
  return ofType(message, "commandBarState");
}
