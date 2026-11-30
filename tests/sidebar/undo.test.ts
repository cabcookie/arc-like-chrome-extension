// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { UnpinnedReport } from "../../src/core/messages";
import { click, render } from "./fake-channel";
import { spaceInUse } from "./states";

// ARC-46, frame 5 of the mock-up (ARC-24): after an unpin, a dark bar above
// the Space icons says "Unpinned" and offers "Undo" for 5 seconds.

afterEach(() => vi.useRealTimers());

const NOW = 1_000_000;

const unpinned = (entryId: string, undoUntil = NOW + 5_000): UnpinnedReport => ({
  type: "unpinned",
  entryId,
  tabId: 4,
  title: "Calendar",
  undoUntil,
});

/** Time passes, and Svelte draws what it changed. */
function advance(ms: number): void {
  vi.advanceTimersByTime(ms);
  flushSync();
}

/** The sidebar, open, with the clock stopped at NOW. */
async function sidebar() {
  const rendered = await render(spaceInUse());
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"], now: NOW });
  return { ...rendered, bar: () => rendered.$(".toast") };
}

describe("the unpin undo bar", () => {
  it("is not there before an unpin", async () => {
    const { bar } = await sidebar();

    expect(bar()).toBeNull();
  });

  it("appears above the Space icons on an unpin, with its words", async () => {
    const { bar, channel, $ } = await sidebar();

    channel.report(unpinned("b1"));

    expect(bar()?.getAttribute("role")).toBe("status");
    expect(bar()?.querySelector("span")?.textContent).toBe("Unpinned");
    expect(bar()?.querySelector("button")?.textContent).toBe("Undo");
    expect(bar()?.nextElementSibling).toBe($("nav.spaces"));
  });

  it("sends undoUnpin on Undo, and goes", async () => {
    const { bar, channel } = await sidebar();
    channel.report(unpinned("b1"));

    click(bar()?.querySelector("button"));

    expect(channel.sent).toEqual([{ type: "undoUnpin", entryId: "b1" }]);
    expect(bar()).toBeNull();
  });

  it("stays until undoUntil, and goes then", async () => {
    const { bar, channel } = await sidebar();
    channel.report(unpinned("b1"));

    advance(4_999);
    expect(bar()).not.toBeNull();

    advance(1);
    expect(bar()).toBeNull();
  });

  it("is replaced by a new unpin, which gets its own 5 seconds", async () => {
    const { bar, channel, $$ } = await sidebar();
    channel.report(unpinned("b1"));
    advance(3_000);

    channel.report(unpinned("b2", NOW + 8_000));
    advance(4_000);

    expect($$(".toast")).toHaveLength(1);
    click(bar()?.querySelector("button"));
    expect(channel.sent).toEqual([{ type: "undoUnpin", entryId: "b2" }]);
  });

  it("does not appear for an unpin whose undo is over", async () => {
    const { bar, channel } = await sidebar();

    channel.report(unpinned("b1", NOW - 1));

    expect(bar()).toBeNull();
  });

  it("does not appear for a pin or a copied link", async () => {
    const { bar, channel } = await sidebar();

    channel.report({ type: "pinned", entryId: "b1", tabId: 4 });
    channel.report({ type: "linkCopied", url: "https://example.com/" });

    expect(bar()).toBeNull();
  });
});
