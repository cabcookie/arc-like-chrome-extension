// The messages the sidebar sends to the core, and the state it gets back.

import { SPACE_COLORS, type SpaceColor } from "./adapter";

export type CoreRequest = { type: "getState" };

/** Asks the core to create a Space; the answer is the new Space. */
export type CreateSpaceRequest = { type: "createSpace"; name: string; color: SpaceColor };

export interface CoreState {
  name: string;
}

const ofType = (message: unknown, type: string): message is Record<string, unknown> =>
  typeof message === "object" &&
  message !== null &&
  (message as { type?: unknown }).type === type;

export function isCoreRequest(message: unknown): message is CoreRequest {
  return ofType(message, "getState");
}

export function isCreateSpaceRequest(message: unknown): message is CreateSpaceRequest {
  return (
    ofType(message, "createSpace") &&
    typeof message.name === "string" &&
    (SPACE_COLORS as readonly unknown[]).includes(message.color)
  );
}
