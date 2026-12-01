// The requests about experimental features (ARC-80), for the options page, and
// the report the sidebar gets when the switch changes.

import { ofType } from "../messages";

/** Asks whether the switch "Experimental features" is on; the answer is `{ on }`. */
export type ExperimentalSettingRequest = { type: "experimentalSetting" };

/** Turns the switch on or off at once, and stores it. */
export type SetExperimentalRequest = { type: "setExperimental"; on: boolean };

/** Asks for the experimental features; the answer is a list of `{ id, description }`. */
export type ExperimentalFeaturesRequest = { type: "experimentalFeatures" };

/** Reported to the sidebar when the switch changes, so it can show or hide what the flags guard. */
export type ExperimentalChangedReport = { type: "experimentalChanged"; on: boolean };

export function isExperimentalSettingRequest(message: unknown): message is ExperimentalSettingRequest {
  return ofType(message, "experimentalSetting");
}

export function isSetExperimentalRequest(message: unknown): message is SetExperimentalRequest {
  return ofType(message, "setExperimental") && typeof message.on === "boolean";
}

export function isExperimentalFeaturesRequest(message: unknown): message is ExperimentalFeaturesRequest {
  return ofType(message, "experimentalFeatures");
}
