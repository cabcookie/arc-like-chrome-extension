// The keys Firefox takes for an extension's command (MDN, "commands",
// shortcut values): one or two modifiers and a key, a function key or a
// media key on its own, or none at all.

const MODIFIERS = "(?:Alt|Ctrl|Command|MacCtrl)";
const KEYS = "(?:[A-Z0-9]|Comma|Period|Home|End|PageUp|PageDown|Space|Insert|Delete|Up|Down|Left|Right)";
const FUNCTION_KEY = "F(?:[1-9]|1[0-2])";
const MEDIA_KEY = "Media(?:NextTrack|PlayPause|PrevTrack|Stop)";

const SHORTCUT = new RegExp(
  `^(?:${MODIFIERS}\\+(?:(?:Shift|${MODIFIERS})\\+)?(?:${KEYS}|${FUNCTION_KEY})|(?:Shift\\+)?${FUNCTION_KEY}|${MEDIA_KEY}|)$`,
);

/** Whether Firefox takes the value as a command's key; the empty string removes the key. */
export const isShortcut = (value: unknown): value is string => typeof value === "string" && SHORTCUT.test(value);
