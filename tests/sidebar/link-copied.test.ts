// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import { click, render, settle } from "./fake-channel";
import { spaceInUse } from "./states";

// ARC-50, frame 6 of the mock-up (choice 7, ARC-35): after a copy, the copy
// button shows a check in the accent colour and a small dark label "Link
// copied" shows under it, both for 2 seconds.

afterEach(() => vi.useRealTimers());

const copied = { type: "linkCopied", url: "https://example.com/" } as const;

/** Time passes, and Svelte draws what it changed. */
function advance(ms: number): void {
  vi.advanceTimersByTime(ms);
  flushSync();
}

/** The sidebar, open, with the clock stopped unless the test needs it running. */
async function sidebar({ stopClock = true } = {}) {
  const rendered = await render(spaceInUse());
  if (stopClock) vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
  const button = () => rendered.$("button[title='Copy link']");
  return { ...rendered, button, label: () => rendered.$(".header .bubble") };
}

describe("the \"Link copied\" confirmation", () => {
  it("is not there before a copy", async () => {
    const { button, label } = await sidebar();

    expect(label()).toBeNull();
    expect(button()?.classList.contains("done")).toBe(false);
  });

  it("shows a check on the copy button and \"Link copied\" under it on a linkCopied report, as after ⌥⇧C", async () => {
    const { button, label, channel } = await sidebar();

    channel.report(copied);

    expect(label()?.textContent).toBe("Link copied");
    expect(label()?.getAttribute("role")).toBe("status");
    expect(button()?.classList.contains("done")).toBe(true);
    expect(button()?.querySelector("svg path")?.getAttribute("d")).toBe("M3.5 8.5l3 3 6-7");
  });

  it("goes after 2 seconds, and the copy icon comes back", async () => {
    const { button, label, channel } = await sidebar();
    channel.report(copied);

    advance(1_999);
    expect(label()).not.toBeNull();
    advance(1);

    expect(label()).toBeNull();
    expect(button()?.classList.contains("done")).toBe(false);
    expect(button()?.querySelector("svg rect")).not.toBeNull();
  });

  it("restarts the 2 seconds on a new copy", async () => {
    const { label, channel } = await sidebar();
    channel.report(copied);
    advance(1_500);

    channel.report(copied);
    advance(1_999);
    expect(label()).not.toBeNull();
    advance(1);

    expect(label()).toBeNull();
  });

  it("shows after a click on the copy button", async () => {
    const { button, label } = await sidebar({ stopClock: false });

    click(button());
    await vi.waitFor(() => expect(label()?.textContent).toBe("Link copied"));
    expect(button()?.classList.contains("done")).toBe(true);
  });

  it("does not show when the clipboard refuses the click's copy", async () => {
    const { button, label, channel } = await sidebar({ stopClock: false });
    channel.copy = () => Promise.reject(new Error("Clipboard write was blocked"));

    click(button());
    await settle();

    expect(label()).toBeNull();
  });

  it("does not show in a panel opened after the copy", async () => {
    const { channel } = await sidebar({ stopClock: false });
    channel.report(copied);

    const { $ } = await render(spaceInUse());

    expect($(".header .bubble")).toBeNull();
    expect($("button[title='Copy link']")?.classList.contains("done")).toBe(false);
  });
});
