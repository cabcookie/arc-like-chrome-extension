import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox, type Page } from "./harness";

// Reordering Spaces in a real Firefox (ARC-58, frame 13): the sidebar page
// gets the drag events Firefox fires for a drag of a Space's dot, sends the
// move to the core, which stores the order, and the number keys follow it.
let firefox: Firefox;
let sidebar: Page;

beforeAll(async () => {
  firefox = await startFirefox();
  sidebar = await firefox.openSidebarPage();
});

afterAll(() => firefox?.close());

interface Space {
  id: string;
  name: string;
}

/** The Spaces' names in the order the core stored. */
const storedOrder = () =>
  sidebar.evaluate<string[]>(
    `browser.storage.local.get("spaces").then(({ spaces }) => [...spaces.spaces].sort((a, b) => a.order - b.order).map((s) => s.name))`,
  );

/** The Space dots' names, left to right, as the sidebar shows them. */
const dots = () =>
  sidebar.evaluate<string[]>(`[...document.querySelectorAll("nav .space:not(.add)")].map((d) => d.title)`);

/**
 * Drags the dot of the Space `from` onto the left half of the dot of `to`,
 * with the events Firefox fires for a drag, carrying one DataTransfer.
 */
const dragDot = (from: string, to: string) =>
  sidebar.evaluate(`(() => {
    const dot = (name) => document.querySelector("nav .space[title='" + name + "']");
    const source = dot(${JSON.stringify(from)});
    const target = dot(${JSON.stringify(to)});
    const box = target.getBoundingClientRect();
    const dataTransfer = new DataTransfer();
    const fire = (element, type) =>
      element.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, clientX: box.left + 2, clientY: box.top + box.height / 2, dataTransfer }));
    fire(source, "dragstart");
    fire(target, "dragenter");
    fire(target, "dragover");
    fire(target, "drop");
    fire(source, "dragend");
    return true;
  })()`);

const activeName = async () => {
  const state = (await firefox.sendToCore({ type: "sidebarState" })) as { spaces: Space[]; activeSpaceId: string };
  return state.spaces.find((s) => s.id === state.activeSpaceId)?.name;
};

/** The Space keys' modifier (ARC-15): Alt on Windows; the Control key on macOS and Linux. */
const modifier = process.platform === "win32" ? "Alt" : "Ctrl";

it("drags the third dot to the first place: the order is stored, and the first number key goes to that Space", async () => {
  for (const name of ["Work", "Club"]) await firefox.sendToCore({ type: "newSpace", name, color: "green" });
  const personal = ((await firefox.sendToCore({ type: "sidebarState" })) as { spaces: Space[] }).spaces[0]!;
  await firefox.sendToCore({ type: "switchSpace", spaceId: personal.id });
  await expect.poll(dots).toEqual(["Personal", "Work", "Club"]);

  await dragDot("Club", "Personal");

  await expect.poll(dots).toEqual(["Club", "Personal", "Work"]);
  expect(await storedOrder()).toEqual(["Club", "Personal", "Work"]);

  await firefox.pressKey(`${modifier}+1`);
  await expect.poll(activeName).toBe("Club");
});
