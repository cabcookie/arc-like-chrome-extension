// @vitest-environment happy-dom
import { flushSync } from "svelte";
import { describe, expect, it } from "vitest";
import type { SidebarState } from "../../src/core/sidebar/state";
import { click, render } from "./fake-channel";
import { press, type } from "./mount";
import { spaceInUse } from "./states";

// ARC-72, frames 21 and 22 and choice 22 of the mock-up approved in ARC-70:
// Edit pinned tab, a card with the pinned tab's name and address. The address
// is http or https; one without a scheme gets https://; anything else turns
// the field red, with a line that says what is wanted, and Save stays grey.

const ERROR = "Enter a web address, starting with https:// or http://";

/** Frame 1 with a pinned tab "Settings" of an about: page, pinned with ⌘D. */
function withAboutPage(): SidebarState {
  const state = spaceInUse();
  const about = { kind: "entry" as const, id: "prefs", title: "Settings", url: "about:preferences", open: false, drifted: false };
  return { ...state, pinned: { ...state.pinned, children: [...state.pinned.children, about] } };
}

async function card(id = "calendar", state = spaceInUse()) {
  const rendered = await render(state);
  const target = rendered.target.querySelector(`[role='treeitem'][data-id='${id}'] > .row`)!;
  target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 30, clientY: 50 }));
  flushSync();
  click(rendered.$$("[role=menu] [role=menuitem]").find((i) => i.firstChild?.textContent === "Edit pinned tab…"));
  const name = rendered.$<HTMLInputElement>("[role=dialog] input[aria-label='Name']")!;
  const address = rendered.$<HTMLInputElement>("[role=dialog] input[aria-label='Address']")!;
  const button = (words: string) => rendered.$$("[role=dialog] button").find((b) => b.textContent === words)!;
  const error = () => rendered.$("[role=dialog] .field-error");
  return { ...rendered, name, address, save: button("Save"), cancel: button("Cancel"), error };
}

describe("the Edit pinned tab card", () => {
  it("shows the heading, the name selected, the address, Cancel and Save, and no red line", async () => {
    const { $, name, address, save, cancel, error } = await card();

    expect($("[role=dialog] h2")?.textContent).toBe("Edit pinned tab");
    expect([...$("[role=dialog]")!.querySelectorAll("label")].map((l) => l.textContent)).toEqual(["Name", "Address"]);
    expect(name.value).toBe("Calendar");
    expect(document.activeElement).toBe(name);
    expect(address.value).toBe("https://calendar.example/");
    expect([cancel.textContent, save.textContent]).toEqual(["Cancel", "Save"]);
    expect(error()).toBeNull();
    expect(address.getAttribute("aria-invalid")).not.toBe("true");
  });

  it("saves a new name and address on Save, as one change to the bookmark", async () => {
    const { channel, name, address, save, $ } = await card();

    type(name, "Week");
    type(address, "https://calendar.example/week");
    click(save);

    expect(channel.sent).toEqual([{ type: "editEntry", id: "calendar", title: "Week", url: "https://calendar.example/week" }]);
    expect($("[role=dialog]")).toBeNull();
  });

  it("takes an address without a scheme as https://", async () => {
    const { channel, address } = await card();

    type(address, "calendar.example.org/week");
    press(address, "Enter");

    expect(channel.sent).toEqual([
      { type: "editEntry", id: "calendar", title: "Calendar", url: "https://calendar.example.org/week" },
    ]);
  });

  it("sends only the name when the address stays as it was", async () => {
    const { channel, name } = await card();

    type(name, "Week");
    press(name, "Enter");

    expect(channel.sent).toEqual([{ type: "editEntry", id: "calendar", title: "Week" }]);
  });

  it("sends nothing when nothing changed, on Cancel, or on Esc", async () => {
    const first = await card();
    click(first.save);
    const second = await card();
    type(second.name, "Week");
    click(second.cancel);
    const third = await card();
    type(third.address, "https://other.example/");
    press(third.address, "Escape");

    expect([first.channel.sent, second.channel.sent, third.channel.sent]).toEqual([[], [], []]);
    expect(third.$("[role=dialog]")).toBeNull();
  });

  it.each(["calendar.example.org/week 49", "javascript:alert(1)", "file:///home/user/notes.html", "about:blank", ""])(
    "turns the field red for %j, says what is wanted, and keeps Save grey",
    async (typed) => {
      const { channel, address, save, error } = await card();

      type(address, typed);

      expect(address.classList.contains("invalid")).toBe(true);
      expect(address.getAttribute("aria-invalid")).toBe("true");
      expect(error()?.textContent).toBe(ERROR);
      expect(address.getAttribute("aria-describedby")).toBe(error()?.id);
      expect(save.getAttribute("aria-disabled")).toBe("true");
      click(save);
      press(address, "Enter");
      expect(channel.sent).toEqual([]);
    },
  );

  it("clears the red once the address is one again", async () => {
    const { address, save, error } = await card();

    type(address, "calendar example");
    type(address, "calendar.example/week");

    expect(address.classList.contains("invalid")).toBe(false);
    expect(error()).toBeNull();
    expect(save.getAttribute("aria-disabled")).toBeNull();
  });

  it("keeps an about: page's address, with no red line, until the user edits it", async () => {
    const { channel, name, address, error, save } = await card("prefs", withAboutPage());

    expect(address.value).toBe("about:preferences");
    expect(error()).toBeNull();
    type(name, "Firefox settings");
    click(save);

    expect(channel.sent).toEqual([{ type: "editEntry", id: "prefs", title: "Firefox settings" }]);
  });

  it("saves nothing with an empty name", async () => {
    const { channel, name, save } = await card();

    type(name, "  ");
    click(save);

    expect(channel.sent).toEqual([]);
  });
});
