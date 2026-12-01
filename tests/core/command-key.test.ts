import { describe, expect, it } from "vitest";
import { isCommandKey } from "../../src/core/command-bar/command-key";

// The ⌘L the script in every page takes for the command bar (ARC-94, choice
// 28): ⌘L on a Mac, Ctrl+L on Windows and Linux, and no other key.

const press = (key: string, held: { meta?: boolean; ctrl?: boolean; shift?: boolean; alt?: boolean } = {}) => ({
  key,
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
