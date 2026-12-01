// Reads a settings file of any format this version knows (ARC-114, choice
// 55). Each format has its own reader, which never changes once a newer
// format comes; a file of a newer format, or a damaged one, is refused whole.

import { CURRENT_FORMAT, FILE_KIND, type FileReading } from "./data";
import { readFormat1 } from "./format-1";

/** The reader of each format, by its number. */
const READERS: Record<number, (file: Record<string, unknown>, commands: readonly string[]) => FileReading> = {
  1: readFormat1,
};

/**
 * Reads the file's text. `commands` names this version's commands: a key of
 * another command is left out. Nothing is written; the caller writes only
 * what a reading gives.
 */
export function readSettingsFile(text: string, commands: readonly string[]): FileReading {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return { outcome: "damaged" };
  }
  if (typeof file !== "object" || file === null || Array.isArray(file)) return { outcome: "damaged" };
  const fields = file as Record<string, unknown>;
  const { format } = fields;
  if (fields.file !== FILE_KIND || typeof format !== "number" || !Number.isInteger(format) || format < 1) {
    return { outcome: "damaged" };
  }
  if (format > CURRENT_FORMAT) return { outcome: "newer" };
  const reader = READERS[format];
  return reader ? reader(fields, commands) : { outcome: "damaged" };
}
