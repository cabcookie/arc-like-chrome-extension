// The options page's end of its messages to the core (ARC-60).

import { firefox } from "./firefox";

/** Sends a message to the core in the background script and resolves with its answer. */
export const sendToCore = (message: unknown): Promise<unknown> => firefox.runtime.sendMessage(message);
