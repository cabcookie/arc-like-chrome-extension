// The options page's requests for the settings file (ARC-114; its buttons
// come with ARC-117).

import { ofType } from "../messages";

/** Asks the core for the settings file; the answer is an ExportedSettings. */
export type ExportSettingsRequest = { type: "exportSettings" };

/** Asks the core to import a settings file's text; the answer is an ImportResult. */
export type ImportSettingsRequest = { type: "importSettings"; text: string };

export const isExportSettingsRequest = (message: unknown): message is ExportSettingsRequest =>
  ofType(message, "exportSettings");

export const isImportSettingsRequest = (message: unknown): message is ImportSettingsRequest =>
  ofType(message, "importSettings") && typeof message.text === "string";
