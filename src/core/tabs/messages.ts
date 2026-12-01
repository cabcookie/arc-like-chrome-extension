// The messages the sidebar sends about temporary tabs, and the options page
// about adoption and the clean-up period.

import { isCleanUpPeriod, type CleanUpPeriod } from "./clean-up-period";

/** Asks for the active Space's temporary tabs; the answer is the list. */
export type TemporaryTabsRequest = { type: "temporaryTabs" };

/** Asks to open a new temporary tab in the active Space; the answer is the tab. */
export type OpenTemporaryTabRequest = { type: "openTemporaryTab"; url?: string };

/** Asks whether adoption is on; the answer is `{ on }`. */
export type AdoptionSettingRequest = { type: "adoptionSetting" };

/** Turns adoption on or off at once, and stores the setting. */
export type SetAdoptionRequest = { type: "setAdoption"; on: boolean };

/** Asks for the clean-up period (ARC-81); the answer is `{ period }`. */
export type CleanUpPeriodRequest = { type: "cleanUpPeriod" };

/** Changes the clean-up period at once, and stores it. */
export type SetCleanUpPeriodRequest = { type: "setCleanUpPeriod"; period: CleanUpPeriod };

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

export function isAdoptionSettingRequest(message: unknown): message is AdoptionSettingRequest {
  return ofType(message, "adoptionSetting");
}

export function isSetAdoptionRequest(message: unknown): message is SetAdoptionRequest {
  return ofType(message, "setAdoption") && typeof message.on === "boolean";
}

export function isCleanUpPeriodRequest(message: unknown): message is CleanUpPeriodRequest {
  return ofType(message, "cleanUpPeriod");
}

export function isSetCleanUpPeriodRequest(message: unknown): message is SetCleanUpPeriodRequest {
  return ofType(message, "setCleanUpPeriod") && isCleanUpPeriod(message.period);
}
