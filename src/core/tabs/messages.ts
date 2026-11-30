// The messages the sidebar sends about temporary tabs.

/** Asks for the active Space's temporary tabs; the answer is the list. */
export type TemporaryTabsRequest = { type: "temporaryTabs" };

/** Asks to open a new temporary tab in the active Space; the answer is the tab. */
export type OpenTemporaryTabRequest = { type: "openTemporaryTab"; url?: string };

const ofType = (message: unknown, type: string): message is Record<string, unknown> =>
  typeof message === "object" &&
  message !== null &&
  (message as { type?: unknown }).type === type;

export function isTemporaryTabsRequest(message: unknown): message is TemporaryTabsRequest {
  return ofType(message, "temporaryTabs");
}

export function isOpenTemporaryTabRequest(message: unknown): message is OpenTemporaryTabRequest {
  return (
    ofType(message, "openTemporaryTab") &&
    (message.url === undefined || typeof message.url === "string")
  );
}
