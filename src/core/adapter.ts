// The one interface between the browser-agnostic core and the browser.
// Each browser gets one implementation in src/adapters/; the core sees only
// this interface, so a Chrome port swaps the adapter and keeps the core.

/**
 * Handles a message from the sidebar. Returns a promise of the answer, or
 * `undefined` when the message is not for this handler.
 */
export type MessageHandler = (message: unknown) => Promise<unknown> | undefined;

export interface BrowserAdapter {
  /** Registers the handler for messages the sidebar sends to the core. */
  onMessage(handler: MessageHandler): void;
}
