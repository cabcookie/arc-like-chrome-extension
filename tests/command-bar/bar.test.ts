// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import CommandBar from "../../src/command-bar/CommandBar.svelte";
import type { SearchResult } from "../../src/core/visits/search";
import { mountAlone, press, type } from "../sidebar/mount";
import { FakeBarChannel, settle } from "./fake-bar-channel";

// The command bar (ARC-91), as frames 27 to 29 and 31 draw it and choices 31
// to 34 decide: the field names the active Space, the empty bar lists
// nothing, results come best first, at most 8, followed by the last line, and
// the keyboard and a click open what is selected.

const pinned: SearchResult = {
  kind: "entry",
  entryId: "b7",
  title: "Club schedule",
  url: "https://example.org/club/schedule",
  opens: "focusTab",
};
const tab: SearchResult = { kind: "tab", tabId: 12, title: "Club news", url: "https://example.org/club/news", opens: "focusTab" };
const visited: SearchResult = {
  kind: "page",
  title: "Training times for the club",
  url: "https://example.org/club/training",
  opens: "openPage",
};

async function bar({ mac = false, channel = new FakeBarChannel() } = {}) {
  const close = vi.fn();
  const mounted = mountAlone(CommandBar, { channel, mac, onclose: close });
  await settle();
  const field = mounted.$<HTMLInputElement>("input")!;
  const rows = () => mounted.$$('[role="option"]');
  const typeIn = async (text: string) => {
    type(field, text);
    await settle();
  };
  return { ...mounted, channel, close, field, rows, typeIn };
}

const texts = (rows: HTMLElement[]) => rows.map((row) => row.textContent?.replace(/\s+/g, " ").trim());
const selected = (rows: HTMLElement[]) => rows.findIndex((row) => row.getAttribute("aria-selected") === "true");

describe("the empty command bar", () => {
  it("is a dialog labelled Command bar whose field names the active Space and has the keyboard", async () => {
    const { $, field } = await bar();

    expect($('[role="dialog"]')?.getAttribute("aria-label")).toBe("Command bar");
    expect(field.placeholder).toBe("Search “Work” or enter an address");
    expect(document.activeElement).toBe(field);
  });

  it("gives its field the keyboard again whenever its page gets the focus", async () => {
    const { field } = await bar();
    field.blur();
    expect(document.activeElement).not.toBe(field);

    window.dispatchEvent(new FocusEvent("focus"));

    expect(document.activeElement).toBe(field);
  });

  it("lists nothing, not even the last line (choice 32)", async () => {
    const { rows, $ } = await bar();

    expect(rows()).toEqual([]);
    expect($(".no-result")).toBeNull();
  });
});

describe("typing in the command bar", () => {
  it("asks the core for at most 8 results and lists them, then the last line, with the first selected", async () => {
    const channel = new FakeBarChannel();
    channel.answer = () => [pinned, tab, visited];
    const { rows, typeIn } = await bar({ channel });

    await typeIn("club");

    expect(channel.searches).toEqual([{ query: "club", limit: 8 }]);
    expect(texts(rows())).toEqual([
      "C Club schedule example.org/club/schedule Pinned tab",
      "C Club news example.org/club/news Open tab",
      "T Training times for the club example.org/club/training Visited",
      "Search “club” with DuckDuckGo Ctrl+Enter",
    ]);
    expect(selected(rows())).toBe(0);
  });

  it("shows ⌘↵ at the end of the last line on a Mac", async () => {
    const { rows, typeIn } = await bar({ mac: true });

    await typeIn("club");

    expect(texts(rows())).toEqual(["Search “club” with DuckDuckGo ⌘↵"]);
  });

  it("lists at most 8 results", async () => {
    const channel = new FakeBarChannel();
    channel.answer = () => Array.from({ length: 10 }, (_, n) => ({ ...visited, url: `https://example.org/${n}` }));
    const { rows, typeIn } = await bar({ channel });

    await typeIn("training");

    expect(rows()).toHaveLength(9);
  });

  it("offers to open text that is an address", async () => {
    const { rows, typeIn } = await bar();

    await typeIn("news.example.com");

    expect(texts(rows()).at(-1)).toBe("Open news.example.com Ctrl+Enter");
  });

  it("says that nothing in the Space matches and selects the last line (choice 34)", async () => {
    const { rows, typeIn, $ } = await bar();

    await typeIn("zebra crossing rules");

    expect($(".no-result")?.textContent).toBe("Nothing in “Work” matches.");
    expect(texts(rows())).toEqual(["Search “zebra crossing rules” with DuckDuckGo Ctrl+Enter"]);
    expect(selected(rows())).toBe(0);
  });

  it("keeps the newest query's results when an older answer comes late", async () => {
    const channel = new FakeBarChannel();
    let answerFirst: (results: SearchResult[]) => void = () => undefined;
    channel.answer = (query) => (query === "c" ? new Promise((done) => (answerFirst = done)) : [tab]);
    const { rows, typeIn } = await bar({ channel });

    await typeIn("c");
    await typeIn("club");
    answerFirst([pinned, visited]);
    await settle();

    expect(texts(rows())[0]).toBe("C Club news example.org/club/news Open tab");
    expect(rows()).toHaveLength(2);
  });

  it("empties the list again when the field is emptied", async () => {
    const channel = new FakeBarChannel();
    channel.answer = () => [tab];
    const { rows, typeIn } = await bar({ channel });

    await typeIn("club");
    await typeIn("");

    expect(rows()).toEqual([]);
  });
});

describe("the command bar's keyboard", () => {
  async function withResults(mac = false) {
    const channel = new FakeBarChannel();
    channel.answer = () => [pinned, tab, visited];
    const opened = await bar({ channel, mac });
    await opened.typeIn("club");
    return opened;
  }

  it("moves the selection with ↓ and ↑, without wrapping", async () => {
    const { field, rows } = await withResults();

    for (let n = 0; n < 5; n++) press(field, "ArrowDown");
    expect(selected(rows())).toBe(3);
    press(field, "ArrowUp");
    expect(selected(rows())).toBe(2);
    for (let n = 0; n < 5; n++) press(field, "ArrowUp");
    expect(selected(rows())).toBe(0);
  });

  it("opens a pinned tab with Enter, and closes the bar after", async () => {
    const { field, channel, close } = await withResults();

    press(field, "Enter");
    await settle();

    expect(channel.opened).toEqual([{ kind: "entry", entryId: "b7" }]);
    expect(close).toHaveBeenCalledOnce();
  });

  it("calls the page's onopen after it opened a result, and not onclose, when the page gives one (ARC-95)", async () => {
    const channel = new FakeBarChannel();
    channel.answer = () => [pinned];
    const close = vi.fn();
    const opened = vi.fn();
    const { $ } = mountAlone(CommandBar, { channel, mac: false, onclose: close, onopen: opened });
    await settle();
    type($<HTMLInputElement>("input"), "club");
    await settle();

    press($("input"), "Enter");
    await settle();

    expect(channel.opened).toEqual([{ kind: "entry", entryId: "b7" }]);
    expect(opened).toHaveBeenCalledOnce();
    expect(close).not.toHaveBeenCalled();
  });

  it("opens an open tab and a visited page with Enter", async () => {
    const first = await withResults();
    press(first.field, "ArrowDown");
    press(first.field, "Enter");
    await settle();
    expect(first.channel.opened).toEqual([{ kind: "tab", tabId: 12 }]);

    const second = await withResults();
    press(second.field, "ArrowDown");
    press(second.field, "ArrowDown");
    press(second.field, "Enter");
    await settle();
    expect(second.channel.opened).toEqual([{ kind: "page", url: "https://example.org/club/training" }]);
  });

  it("runs the last line with Enter when it is selected", async () => {
    const { field, channel } = await withResults();

    for (let n = 0; n < 3; n++) press(field, "ArrowDown");
    press(field, "Enter");
    await settle();

    expect(channel.opened).toEqual([{ kind: "text", text: "club" }]);
  });

  it("runs the last line with Ctrl+Enter whatever is selected, and with ⌘Enter on a Mac", async () => {
    const pc = await withResults();
    press(pc.field, "Enter", { ctrlKey: true });
    await settle();
    expect(pc.channel.opened).toEqual([{ kind: "text", text: "club" }]);

    const mac = await withResults(true);
    press(mac.field, "Enter", { metaKey: true });
    await settle();
    expect(mac.channel.opened).toEqual([{ kind: "text", text: "club" }]);
  });

  it("opens what Enter selects once the results of the text typed have come", async () => {
    const channel = new FakeBarChannel();
    let answer: (results: SearchResult[]) => void = () => undefined;
    channel.answer = () => new Promise((done) => (answer = done));
    const { field, typeIn } = await bar({ channel });

    await typeIn("club");
    press(field, "Enter");
    await settle();
    expect(channel.opened).toEqual([]);
    answer([tab]);
    await settle();

    expect(channel.opened).toEqual([{ kind: "tab", tabId: 12 }]);
  });

  it("closes the bar with Esc, opening nothing", async () => {
    const { field, channel, close } = await withResults();

    const event = press(field, "Escape");

    expect(close).toHaveBeenCalledOnce();
    expect(event.defaultPrevented).toBe(true);
    expect(channel.opened).toEqual([]);
  });

  it("keeps Tab in the field and leaves other keys to it", async () => {
    const { field } = await withResults();

    expect(press(field, "Tab").defaultPrevented).toBe(true);
    expect(press(field, "ArrowLeft").defaultPrevented).toBe(false);
  });

  it("does nothing on Enter while the field is empty", async () => {
    const { field, channel, close } = await bar();

    press(field, "Enter");
    await settle();

    expect(channel.opened).toEqual([]);
    expect(close).not.toHaveBeenCalled();
  });
});

describe("a click in the command bar", () => {
  it("opens the row clicked, as Enter does", async () => {
    const channel = new FakeBarChannel();
    channel.answer = () => [pinned, tab, visited];
    const { rows, typeIn, close } = await bar({ channel });
    await typeIn("club");

    rows()[1]!.click();
    await settle();

    expect(channel.opened).toEqual([{ kind: "tab", tabId: 12 }]);
    expect(close).toHaveBeenCalledOnce();
  });
});

describe("the command bar while the experimental feature is off", () => {
  it("shows a short line that the feature is off, and no field", async () => {
    const channel = new FakeBarChannel();
    channel.state = { on: false, space: "Work", engine: "DuckDuckGo" };
    const { $ } = await bar({ channel });

    expect($("input")).toBeNull();
    expect($(".off")?.textContent).toBe("The command bar is off. Turn on Experimental features in the extension's settings.");
  });
});
