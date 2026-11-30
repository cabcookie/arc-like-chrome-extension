// Presses a key in Firefox's browser window, the way the user does, so the
// extension's commands fire (ARC-38). WebDriver BiDi's own key input reaches
// only the page, never the browser window's shortcuts, so the harness runs
// Firefox's test input processor (nsITextInputProcessor) in the window, as
// the ARC-4 spike did (spikes/shortcuts/). That needs the system access the
// harness already has.

import type { BiDi } from "./bidi";

/** The keys a combination names: modifiers first, then one letter. */
const MODIFIERS: Record<string, { key: string; code: string; keyCode: number }> = {
  Alt: { key: "Alt", code: "AltLeft", keyCode: 18 },
  Shift: { key: "Shift", code: "ShiftLeft", keyCode: 16 },
  Ctrl: { key: "Control", code: "ControlLeft", keyCode: 17 },
};

/** The chrome-context script that presses the keys and releases them in reverse. */
function pressScript(combo: string): string {
  const parts = combo.split("+");
  const letter = parts.pop()!;
  if (!/^[A-Z]$/.test(letter)) throw new Error(`${combo}: the key must be one letter A to Z`);
  const modifiers = parts.map((name) => {
    const modifier = MODIFIERS[name];
    if (!modifier) throw new Error(`${combo}: no modifier ${name}`);
    return modifier;
  });
  const keys = [...modifiers, { key: letter, code: `Key${letter}`, keyCode: letter.charCodeAt(0) }];
  return `(() => {
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    const tip = Cc["@mozilla.org/text-input-processor;1"].createInstance(Ci.nsITextInputProcessor);
    if (!tip.beginInputTransactionForTests(win)) throw new Error("No text input processor");
    const keys = ${JSON.stringify(keys)};
    for (const key of keys) tip.keydown(new win.KeyboardEvent("", key));
    for (const key of keys.reverse()) tip.keyup(new win.KeyboardEvent("", key));
    return true;
  })()`;
}

/** Presses a combination such as "Alt+Shift+C" in the focused browser window. */
export async function pressKey(bidi: BiDi, combo: string): Promise<void> {
  const { contexts } = await bidi.send<{ contexts: { context: string; url: string }[] }>(
    "browsingContext.getTree",
    { "moz:scope": "chrome", maxDepth: 0 },
  );
  const window = contexts.find((c) => c.url === "chrome://browser/content/browser.xhtml");
  if (!window) throw new Error("No browser window to press a key in");
  const outcome = await bidi.send<{ type: string; exceptionDetails?: { text: string } }>("script.evaluate", {
    target: { context: window.context },
    expression: pressScript(combo),
    awaitPromise: false,
  });
  if (outcome.type === "exception") throw new Error(`${combo}: ${outcome.exceptionDetails?.text}`);
}
