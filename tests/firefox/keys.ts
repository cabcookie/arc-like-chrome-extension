// Presses a key in Firefox's browser window, the way the user does, so the
// extension's commands fire (ARC-38). WebDriver BiDi's own key input reaches
// only the page, never the browser window's shortcuts, so the harness runs
// Firefox's test input processor (nsITextInputProcessor) in the window, as
// the ARC-4 spike did (spikes/shortcuts/). BiDi reaches the browser window
// itself only from Firefox 141 on, so the script runs in a background tab with
// Firefox's own settings page, which runs with the browser's privileges. That
// needs the system access the harness already has.

import type { BiDi } from "./bidi";

/** The keys a combination names: modifiers first, then one letter, digit or named key. */
const MODIFIERS: Record<string, { key: string; code: string; keyCode: number }> = {
  Alt: { key: "Alt", code: "AltLeft", keyCode: 18 },
  Shift: { key: "Shift", code: "ShiftLeft", keyCode: 16 },
  Ctrl: { key: "Control", code: "ControlLeft", keyCode: 17 },
};

/** The keys a combination may end in besides a letter or a digit: the arrow keys, Enter and Escape. */
const NAMED: Record<string, number> = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Enter: 13, Escape: 27 };

/** The last key of a combination: one letter A to Z, one digit, or a named key. */
function lastKey(combo: string, name: string): { key: string; code: string; keyCode: number } {
  const keyCode = NAMED[name];
  if (keyCode !== undefined) return { key: name, code: name, keyCode };
  if (!/^[A-Z0-9]$/.test(name)) throw new Error(`${combo}: the key must be one letter A to Z, one digit, an arrow key, Enter or Escape`);
  return { key: name, code: /\d/.test(name) ? `Digit${name}` : `Key${name}`, keyCode: name.charCodeAt(0) };
}

/** The chrome-context script that presses the keys and releases them in reverse. */
function pressScript(combo: string): string {
  const parts = combo.split("+");
  const last = lastKey(combo, parts.pop()!);
  const modifiers = parts.map((name) => {
    const modifier = MODIFIERS[name];
    if (!modifier) throw new Error(`${combo}: no modifier ${name}`);
    return modifier;
  });
  const keys = [...modifiers, last];
  return `(() => {
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    const tip = Components.classes["@mozilla.org/text-input-processor;1"]
      .createInstance(Components.interfaces.nsITextInputProcessor);
    if (!tip.beginInputTransactionForTests(win)) throw new Error("No text input processor");
    const keys = ${JSON.stringify(keys)};
    for (const key of keys) tip.keydown(new win.KeyboardEvent("", key));
    for (const key of keys.reverse()) tip.keyup(new win.KeyboardEvent("", key));
    return true;
  })()`;
}

/** A privileged page to run the key presses from. */
const PRIVILEGED_PAGE = "about:preferences";

/**
 * Opens the privileged page in a background tab, so the active tab stays as
 * it is, and returns its browsing context.
 */
export async function openKeyboard(bidi: BiDi): Promise<string> {
  const { context } = await bidi.send<{ context: string }>("browsingContext.create", {
    type: "tab",
    background: true,
  });
  await bidi.send("browsingContext.navigate", { context, url: PRIVILEGED_PAGE, wait: "complete" });
  return context;
}

/**
 * Presses a combination such as "Alt+Shift+C", "Ctrl+1", "Alt+ArrowLeft",
 * "Enter" or "Escape" in the focused browser window; a key in the page or popup that has
 * the keyboard reaches it as the user's would.
 */
export async function pressKey(bidi: BiDi, keyboard: string, combo: string): Promise<void> {
  const outcome = await bidi.send<{ type: string; exceptionDetails?: { text: string } }>("script.evaluate", {
    target: { context: keyboard },
    expression: pressScript(combo),
    awaitPromise: false,
  });
  if (outcome.type === "exception") throw new Error(`${combo}: ${outcome.exceptionDetails?.text}`);
}
