// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { showSwitchVersions } from "../../src/entrypoints/options/switch-versions";
import { loadOptionsPage, settle, text } from "./fake-core";

// ARC-117, frames 41 to 47, choices 51, 52 and 58: the section Switch
// versions, last on the options page, with the channel link, Export settings…
// and Import settings…, and the lines that say what each did.

beforeEach(loadOptionsPage);
afterEach(() => vi.restoreAllMocks());

const SWITCH_PAGE = "https://cabcookie.github.io/browse-like-with-arc/docs/switch.html";

const section = () => document.querySelector<HTMLElement>("[data-switch-versions]")!;
const button = (name: string) =>
  [...section().querySelectorAll("button")].find((b) => text(b) === name) as HTMLButtonElement;
const fileInput = () => section().querySelector<HTMLInputElement>("input[type='file']")!;
const exportStatus = () => section().querySelector<HTMLElement>("[data-export-status]")!;
const importStatus = () => section().querySelector<HTMLElement>("[data-import-status]")!;
const lines = (status: HTMLElement) => [...status.querySelectorAll("p")].map((line) => text(line));

const EXPORTED = { fileName: "browse-like-with-arc-settings-2026-12-01.json", spaces: 3, text: '{"file":"x"}' };

/** A fake core for the section: it records every message and answers export and import. */
function core(importAnswer: unknown = { outcome: "imported", spaces: 3, leftOut: false }) {
  const sent: unknown[] = [];
  const send = (message: unknown): Promise<unknown> => {
    sent.push(message);
    const { type } = message as { type: string };
    if (type === "exportSettings") return Promise.resolve(EXPORTED);
    if (type === "importSettings") return Promise.resolve(importAnswer);
    return Promise.resolve(undefined);
  };
  return { send, sent };
}

/** Chooses a file in the section's file input, as Firefox's file picker does. */
async function choose(content: string, name = "settings.json") {
  const file = new File([content], name, { type: "application/json" });
  Object.defineProperty(fileInput(), "files", { value: [file], configurable: true });
  fileInput().dispatchEvent(new Event("change"));
  for (let i = 0; i < 5; i++) await settle();
}

describe("the section Switch versions on the options page", () => {
  it("comes last on the page, below Experimental features, with a line above its heading", () => {
    showSwitchVersions(document, core().send, "stable");

    expect(text(section().querySelector("h2"))).toBe("Switch versions");
    expect(section().previousElementSibling?.tagName).toBe("HR");
    const experimental = document.querySelector("[data-experimental]")!;
    expect(experimental.compareDocumentPosition(section()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(section().nextElementSibling?.tagName ?? "SCRIPT").toBe("SCRIPT");
  });

  it("has the channel link at its top, and Experimental features keeps no link", () => {
    showSwitchVersions(document, core().send, "stable");

    const first = section().querySelector("h2")!.nextElementSibling!;
    expect(first.querySelector("a")).not.toBeNull();
    expect(document.querySelectorAll("[data-experimental] a")).toHaveLength(0);
  });

  it("reads “Try new features earlier in the beta” in the stable version", () => {
    showSwitchVersions(document, core().send, "stable");

    const links = [...section().querySelectorAll("a")];
    expect(links.map((a) => text(a))).toEqual(["Try new features earlier in the beta"]);
  });

  it("reads “Switch to another version” in the beta, the alpha and a development build", () => {
    for (const channel of ["beta", "alpha", "development"] as const) {
      loadOptionsPage();
      showSwitchVersions(document, core().send, channel);

      const links = [...section().querySelectorAll("a")];
      expect(links.map((a) => text(a)), channel).toEqual(["Switch to another version"]);
    }
  });

  it("opens the website's page on switching in a new tab, from every channel", () => {
    for (const channel of ["stable", "beta", "alpha", "development"] as const) {
      loadOptionsPage();
      showSwitchVersions(document, core().send, channel);

      const link = section().querySelector("a")!;
      expect(link.getAttribute("href"), channel).toBe(SWITCH_PAGE);
      expect(link.target, channel).toBe("_blank");
    }
  });

  it("has the two buttons, each with the design doc's grey line", () => {
    showSwitchVersions(document, core().send, "stable");

    expect(text(button("Export settings…").parentElement!.querySelector(".note"))).toBe(
      "Saves your settings and your Spaces in a file, to import in another version, such as the beta. Your pinned tabs are bookmarks and stay without it.",
    );
    expect(text(button("Import settings…").parentElement!.querySelector(".note"))).toBe(
      "Takes the settings and the Spaces from a file that Export settings saved. A Space here that holds pinned tabs stays.",
    );
  });
});

describe("Export settings…", () => {
  it("saves the core's settings file as a plain download: a link with the download attribute to a blob: address", async () => {
    const { send, sent } = core();
    const clicked: { href: string; download: string; blob: Blob | undefined }[] = [];
    const blobs = new Map<string, Blob>();
    const create = vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      const url = `blob:moz-extension://test/${blobs.size}`;
      blobs.set(url, blob as Blob);
      return url;
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push({ href: this.href, download: this.download, blob: blobs.get(this.href) });
    });
    showSwitchVersions(document, send, "stable");

    button("Export settings…").click();
    for (let i = 0; i < 5; i++) await settle();

    expect(sent).toEqual([{ type: "exportSettings" }]);
    expect(create).toHaveBeenCalledTimes(1);
    expect(clicked).toHaveLength(1);
    expect(clicked[0]!.href).toMatch(/^blob:/);
    expect(clicked[0]!.download).toBe(EXPORTED.fileName);
    expect(await clicked[0]!.blob!.text()).toBe(EXPORTED.text);
  });

  it("names the saved file in the line under the button (frame 43)", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:moz-extension://test/1");
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    showSwitchVersions(document, core().send, "stable");

    button("Export settings…").click();
    for (let i = 0; i < 5; i++) await settle();

    expect(lines(exportStatus())).toEqual(["Saved as “browse-like-with-arc-settings-2026-12-01.json”."]);
    expect(button("Export settings…").parentElement!.contains(exportStatus())).toBe(true);
  });
});

describe("Import settings…", () => {
  it("opens Firefox's file picker through a file input that takes one file", () => {
    showSwitchVersions(document, core().send, "stable");
    const opened = vi.spyOn(fileInput(), "click");

    button("Import settings…").click();

    expect(opened).toHaveBeenCalledTimes(1);
    expect(fileInput().multiple).toBe(false);
    expect(fileInput().hidden).toBe(true);
  });

  it("sends the chosen file's text to the core", async () => {
    const { send, sent } = core();
    showSwitchVersions(document, send, "stable");

    await choose('{"file":"browse-like-with-arc-settings"}');

    expect(sent).toEqual([{ type: "importSettings", text: '{"file":"browse-like-with-arc-settings"}' }]);
  });

  it("says how many Spaces came with the settings (frame 44)", async () => {
    showSwitchVersions(document, core({ outcome: "imported", spaces: 3, leftOut: false }).send, "stable");

    await choose("{}");

    expect(lines(importStatus())).toEqual(["Imported your settings and 3 Spaces."]);
    expect(button("Import settings…").parentElement!.contains(importStatus())).toBe(true);
    expect(importStatus().querySelector(".error")).toBeNull();
  });

  it("says “1 Space” in the singular", async () => {
    showSwitchVersions(document, core({ outcome: "imported", spaces: 1, leftOut: false }).send, "stable");

    await choose("{}");

    expect(lines(importStatus())).toEqual(["Imported your settings and 1 Space."]);
  });

  it("adds a second line when settings from a newer version were left out (frame 45)", async () => {
    showSwitchVersions(document, core({ outcome: "imported", spaces: 3, leftOut: true }).send, "stable");

    await choose("{}");

    expect(lines(importStatus())).toEqual([
      "Imported your settings and 3 Spaces.",
      "Some settings in this file come from a newer version and were left out.",
    ]);
  });

  it("says in a red line that a damaged file changed nothing (frame 46)", async () => {
    showSwitchVersions(document, core({ outcome: "damaged" }).send, "stable");

    await choose("not json");

    expect(lines(importStatus())).toEqual(["This is not a settings file, or it is damaged. Nothing was changed."]);
    expect(importStatus().querySelector("p")!.classList.contains("error")).toBe(true);
  });

  it("says in a red line that a file of a newer format cannot be read (frame 47)", async () => {
    showSwitchVersions(document, core({ outcome: "newer" }).send, "stable");

    await choose("{}");

    expect(lines(importStatus())).toEqual([
      "This file comes from a newer version and cannot be read here. Nothing was changed.",
    ]);
    expect(importStatus().querySelector("p")!.classList.contains("error")).toBe(true);
  });

  it("draws a refused file's line in red", () => {
    const styles = [...document.querySelectorAll("style")].map((style) => style.textContent).join("\n");

    expect(styles).toMatch(/\.status \.error\s*\{[^}]*color:\s*red/);
  });

  it("lets the same file be chosen again", async () => {
    const { send, sent } = core();
    showSwitchVersions(document, send, "stable");

    await choose("{}");

    expect(fileInput().value).toBe("");
    await choose("{}");
    expect(sent).toHaveLength(2);
  });
});

describe("the lines under the buttons", () => {
  it("are live regions, there from the start, so a screen reader reads each new line aloud", () => {
    showSwitchVersions(document, core().send, "stable");

    for (const status of [exportStatus(), importStatus()]) {
      expect(status.getAttribute("role")).toBe("status");
      expect(lines(status)).toEqual([]);
    }
  });

  it("stay until the page closes", async () => {
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:moz-extension://test/1");
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    showSwitchVersions(document, core().send, "stable");
    button("Export settings…").click();
    await choose("{}");

    vi.useFakeTimers({ toFake: ["setTimeout", "setInterval"] });
    try {
      await vi.advanceTimersByTimeAsync(24 * 60 * 60 * 1000);

      expect(lines(exportStatus())).toEqual(["Saved as “browse-like-with-arc-settings-2026-12-01.json”."]);
      expect(lines(importStatus())).toEqual(["Imported your settings and 3 Spaces."]);
    } finally {
      vi.useRealTimers();
    }
  });
});
