// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { showAdoptionSetting } from "../../src/entrypoints/options/adoption-setting";

// ARC-60, frame 18: the options page's switch for adoption, above the link to
// the setup guide.

const page = readFileSync("src/entrypoints/options/index.html", "utf8");
const settle = () => new Promise((done) => setTimeout(done, 0));

/** The options page with a fake core that answers with the setting `on`. */
async function render({ on = true, mac = true } = {}) {
  const sent: unknown[] = [];
  let setting = on;
  const send = (message: unknown) => {
    sent.push(message);
    const { type, on: value } = message as { type: string; on?: boolean };
    if (type === "setAdoption") setting = value!;
    return Promise.resolve(type === "adoptionSetting" ? { on: setting } : undefined);
  };
  await showAdoptionSetting(document, send, mac);
  const checkbox = document.querySelector<HTMLInputElement>("input[type='checkbox']")!;
  return { sent, checkbox };
}

const text = (selector: string) => document.querySelector(selector)?.textContent?.replace(/\s+/g, " ").trim();

beforeEach(() => {
  document.documentElement.innerHTML = page.replace(/^<!doctype html>/i, "");
});

describe("the adoption setting on the options page", () => {
  it("shows the checkbox, its grey line with ⌘T on a Mac, then the link to the setup guide", async () => {
    const { checkbox } = await render();

    expect(checkbox.labels?.[0]?.textContent?.trim()).toBe("Move tabs from outside a Space into the active Space");
    expect(text("[data-adoption-note]")).toBe(
      "Firefox opens links from other apps, and ⌘T, outside every Space. With this on, such a tab moves to the active Space at once. With it off, it stays outside every Space, and the sidebar does not list it.",
    );
    const order = [
      ...document.body.querySelectorAll("input[data-adoption], [data-adoption-note], a[href='setup.html']"),
    ].map((e) => e.tagName);
    expect(order).toEqual(["INPUT", "P", "A"]);
    expect(text("a")).toBe("Open the setup guide");
  });

  it("says Ctrl+T on Windows and Linux", async () => {
    await render({ mac: false });

    expect(text("[data-adoption-note]")).toContain("Firefox opens links from other apps, and Ctrl+T, outside every Space.");
  });

  it("is ticked when adoption is on, and not when it is off", async () => {
    expect((await render({ on: true })).checkbox.checked).toBe(true);
    expect((await render({ on: false })).checkbox.checked).toBe(false);
  });

  it("turns adoption off and on again when clicked, with no Save button", async () => {
    const { checkbox, sent } = await render({ on: true });

    checkbox.click();
    await settle();
    checkbox.click();
    await settle();

    expect(sent.slice(1)).toEqual([
      { type: "setAdoption", on: false },
      { type: "setAdoption", on: true },
    ]);
    expect([...document.querySelectorAll("button")].map((button) => button.textContent?.trim())).not.toContain("Save");
  });
});
