// The messages the sidebar sends to the core, and the state it gets back.

export type CoreRequest = { type: "getState" };

export interface CoreState {
  name: string;
}

export function isCoreRequest(message: unknown): message is CoreRequest {
  return (
    typeof message === "object" &&
    message !== null &&
    (message as { type?: unknown }).type === "getState"
  );
}
