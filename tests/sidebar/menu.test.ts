// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import Menu from "../../src/entrypoints/sidepanel/Menu.svelte";
import type { MenuItem } from "../../src/entrypoints/sidepanel/menu-item";
import { click } from "./fake-channel";
import { mountAlone, press } from "./mount";

// ARC-48, frame 7: the sidebar's own menu, a small card with its items, a
// line, and destructive items in red below it. Sidebar part 2b reuses it.

function menu(onclose = vi.fn()) {
  const ran: string[] = [];
  const items: MenuItem[] = [
    { label: "New folder", run: () => ran.push("new") },
    { label: "Rename folder", run: () => ran.push("rename") },
    "line",
    { label: "Delete folder", destructive: true, run: () => ran.push("delete") },
  ];
  const rendered = mountAlone(Menu, { items, x: 40, y: 60, label: "Folder actions", onclose });
  const buttons = () => rendered.$$<HTMLButtonElement>("[role=menuitem]");
  return { ...rendered, ran, onclose, buttons };
}

describe("the menu", () => {
  it("shows its items in order, a line, and destructive items in red", () => {
    const { $, buttons } = menu();

    expect($("[role=menu]")?.getAttribute("aria-label")).toBe("Folder actions");
    expect(buttons().map((b) => b.textContent)).toEqual(["New folder", "Rename folder", "Delete folder"]);
    expect($("[role=menu] hr")?.previousElementSibling?.textContent).toBe("Rename folder");
    expect(buttons().map((b) => b.classList.contains("destructive"))).toEqual([false, false, true]);
  });

  it("opens where it is asked to", () => {
    const { $ } = menu();

    expect($("[role=menu]")?.style.left).toBe("40px");
    expect($("[role=menu]")?.style.top).toBe("60px");
  });

  it("stays inside the sidebar when it opens near its right or bottom edge", () => {
    const happy = (window as unknown as { happyDOM: { setInnerWidth(w: number): void; setInnerHeight(h: number): void } }).happyDOM;
    happy.setInnerWidth(288);
    happy.setInnerHeight(600);
    const box = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const left = parseFloat(this.style.left) || 0;
      const top = parseFloat(this.style.top) || 0;
      return { left, top, right: left + 168, bottom: top + 100, width: 168, height: 100, x: left, y: top } as DOMRect;
    });
    try {
      const { $ } = mountAlone(Menu, { items: [{ label: "New folder", run: () => {} }], x: 280, y: 560, label: "Folder actions", onclose: () => {} });

      expect($("[role=menu]")?.style.left).toBe("116px");
      expect($("[role=menu]")?.style.top).toBe("496px");
    } finally {
      box.mockRestore();
    }
  });

  it("runs an item on a click, and closes", () => {
    const { buttons, ran, onclose } = menu();

    click(buttons()[1]);

    expect(ran).toEqual(["rename"]);
    expect(onclose).toHaveBeenCalledOnce();
  });

  it("focuses the first item, moves with the arrow keys and runs the focused item on Enter", () => {
    const { buttons, ran, onclose } = menu();
    expect(document.activeElement).toBe(buttons()[0]);

    press(document.activeElement, "ArrowDown");
    expect(document.activeElement).toBe(buttons()[1]);
    press(document.activeElement, "ArrowDown");
    expect(document.activeElement).toBe(buttons()[2]);
    press(document.activeElement, "ArrowDown");
    expect(document.activeElement).toBe(buttons()[0]);
    press(document.activeElement, "ArrowUp");
    expect(document.activeElement).toBe(buttons()[2]);

    press(document.activeElement, "Enter");
    expect(ran).toEqual(["delete"]);
    expect(onclose).toHaveBeenCalledOnce();
  });

  it("closes on Esc, and on a click outside, without running an item", () => {
    const first = menu();
    press(first.buttons()[0], "Escape");
    expect(first.onclose).toHaveBeenCalledOnce();

    const second = menu();
    second.buttons()[0]!.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    expect(second.onclose).not.toHaveBeenCalled();

    const outside = document.createElement("div");
    document.body.append(outside);
    outside.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    expect(second.onclose).toHaveBeenCalledOnce();
    expect([...first.ran, ...second.ran]).toEqual([]);
  });
});

// ARC-49: an item that does nothing here, such as Delete Space… on the last Space.
describe("a disabled menu item", () => {
  it("shows grey and runs nothing on a click or Enter", () => {
    const ran: string[] = [];
    const onclose = vi.fn();
    const items: MenuItem[] = [
      { label: "Edit Space…", run: () => ran.push("edit") },
      "line",
      { label: "Delete Space…", destructive: true, disabled: true, run: () => ran.push("delete") },
    ];
    const { $$ } = mountAlone(Menu, { items, x: 40, y: 60, label: "Personal", onclose });
    const deleteItem = $$<HTMLButtonElement>("[role=menuitem]")[1];

    expect(deleteItem?.getAttribute("aria-disabled")).toBe("true");
    click(deleteItem);
    deleteItem?.focus();
    press(deleteItem, "Enter");

    expect(ran).toEqual([]);
    expect(onclose).not.toHaveBeenCalled();
  });
});
