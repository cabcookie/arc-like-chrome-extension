// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { click, render, settle } from "./fake-channel";
import { freshInstall, spaceInUse } from "./states";

const press = (input: HTMLInputElement, key: string) =>
  input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

const type = (input: HTMLInputElement, text: string) => {
  input.dispatchEvent(new FocusEvent("focus"));
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
};

// ARC-33, frames 1 and 2: the header shows the address of the tab the
// sidebar's window shows, with Copy link and Reload.
describe("the sidebar's header", () => {
  it("shows the address of the tab its window shows, without the scheme", async () => {
    const { $ } = await render(spaceInUse());

    const address = $<HTMLInputElement>("input[aria-label='Address']")!;
    expect(address.value).toBe("developer.mozilla.org/en-US/docs/Mozilla/Add-ons");
    expect($("button[title='Copy link']")).not.toBeNull();
    expect($("button[title='Reload']")).not.toBeNull();
  });

  it("shows the address of its own window's tab in another window", async () => {
    const { $ } = await render(spaceInUse(), { windowId: 2 });

    expect($<HTMLInputElement>("input[aria-label='Address']")!.value).toBe("notes.example");
  });

  it("is empty, with \"Enter an address\", while the tab shows a new tab page", async () => {
    const { $ } = await render(freshInstall());

    const address = $<HTMLInputElement>("input[aria-label='Address']")!;
    expect(address.value).toBe("");
    expect(address.placeholder).toBe("Enter an address");
  });

  it("takes the tab to the address typed and Enter pressed", async () => {
    const { $, channel } = await render(spaceInUse());
    channel.answer = () => true;
    const address = $<HTMLInputElement>("input[aria-label='Address']")!;

    type(address, "example.org/page");
    press(address, "Enter");
    await settle();

    expect(channel.sent).toEqual([{ type: "navigateTab", tabId: 12, text: "example.org/page" }]);
  });

  it("keeps text that names no address in the field", async () => {
    const { $, channel } = await render(spaceInUse());
    channel.answer = () => false;
    const address = $<HTMLInputElement>("input[aria-label='Address']")!;

    type(address, "container tabs");
    press(address, "Enter");
    await settle();

    expect(address.value).toBe("container tabs");
  });

  it("shows the tab's full address while the user edits, and puts it back on Escape", async () => {
    const { $, channel } = await render(spaceInUse());
    const address = $<HTMLInputElement>("input[aria-label='Address']")!;

    address.dispatchEvent(new FocusEvent("focus"));
    await settle();
    expect(address.value).toBe("https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons");

    type(address, "something else");
    press(address, "Escape");
    await settle();
    expect(address.value).toBe("developer.mozilla.org/en-US/docs/Mozilla/Add-ons");
    expect(channel.sent).toEqual([]);
  });

  it("copies the tab's full address with Copy link", async () => {
    const { $, channel } = await render(spaceInUse());

    click($("button[title='Copy link']"));
    await settle();

    expect(channel.copied).toEqual(["https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons"]);
  });

  it("reloads the tab with Reload", async () => {
    const { $, channel } = await render(spaceInUse());

    click($("button[title='Reload']"));

    expect(channel.sent).toEqual([{ type: "reloadTab", tabId: 12 }]);
  });
});
