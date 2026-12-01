import { describe, expect, it } from "vitest";
import { isCommandKey, matchesShortcut } from "../../src/core/command-bar/command-key";

// The ⌘L the script in every page takes for the command bar (ARC-94, choice
// 28): ⌘L on a Mac, Ctrl+L on Windows and Linux, and no other key.

const press = (
  key: string,
  held: { meta?: boolean; ctrl?: boolean; shift?: boolean; alt?: boolean } = {},
  code = /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key,
) => ({
  key,
  code,
  metaKey: held.meta ?? false,
  ctrlKey: held.ctrl ?? false,
  shiftKey: held.shift ?? false,
  altKey: held.alt ?? false,
});

describe("the command bar's key in a page", () => {
  it("is ⌘L on a Mac", () => {
    expect(isCommandKey(press("l", { meta: true }), true)).toBe(true);
    expect(isCommandKey(press("l", { ctrl: true }), true)).toBe(false);
  });

  it("is Ctrl+L on Windows and Linux", () => {
    expect(isCommandKey(press("l", { ctrl: true }), false)).toBe(true);
    expect(isCommandKey(press("l", { meta: true }), false)).toBe(false);
  });

  it("is the same key with Caps Lock on", () => {
    expect(isCommandKey(press("L", { ctrl: true }), false)).toBe(true);
  });

  it("is no other key: not L alone, not with Shift or Alt as well, not another letter", () => {
    expect(isCommandKey(press("l"), false)).toBe(false);
    expect(isCommandKey(press("L", { ctrl: true, shift: true }), false)).toBe(false);
    expect(isCommandKey(press("l", { ctrl: true, alt: true }), false)).toBe(false);
    expect(isCommandKey(press("l", { ctrl: true, meta: true }), false)).toBe(false);
    expect(isCommandKey(press("k", { ctrl: true }), false)).toBe(false);
  });
});

// The key the user set for the command bar, as Firefox names it, which the
// same script takes in a web page (ARC-94), so Firefox's command fires only
// where no page has the keyboard.
describe("the command bar's own key in a page", () => {
  it("is Ctrl+Shift+L as Ctrl, Shift and L on Windows and Linux", () => {
    expect(matchesShortcut(press("L", { ctrl: true, shift: true }), "Ctrl+Shift+L", false)).toBe(true);
    expect(matchesShortcut(press("L", { ctrl: true }), "Ctrl+Shift+L", false)).toBe(false);
    expect(matchesShortcut(press("L", { ctrl: true, shift: true, alt: true }), "Ctrl+Shift+L", false)).toBe(false);
  });

  it("is ⌘⇧L on a Mac, where Firefox's Ctrl is ⌘ and MacCtrl is Control", () => {
    expect(matchesShortcut(press("L", { meta: true, shift: true }), "Ctrl+Shift+L", true)).toBe(true);
    expect(matchesShortcut(press("L", { ctrl: true, shift: true }), "Ctrl+Shift+L", true)).toBe(false);
    expect(matchesShortcut(press("k", { ctrl: true, alt: true }, "KeyK"), "MacCtrl+Alt+K", true)).toBe(true);
  });

  it("knows a letter by its key, and by its place when Option changed the character", () => {
    expect(matchesShortcut(press("˚", { meta: true, alt: true }, "KeyK"), "Ctrl+Alt+K", true)).toBe(true);
    expect(matchesShortcut(press("7", { ctrl: true, shift: true }, "Digit7"), "Ctrl+Shift+7", false)).toBe(true);
  });

  it("is no key when the user removed it or set a key the script does not know, such as F5", () => {
    expect(matchesShortcut(press("L", { ctrl: true, shift: true }), undefined, false)).toBe(false);
    expect(matchesShortcut(press("F5", { ctrl: true }, "F5"), "Ctrl+F5", false)).toBe(false);
  });
});
