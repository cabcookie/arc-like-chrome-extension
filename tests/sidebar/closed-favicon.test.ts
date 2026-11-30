// @vitest-environment happy-dom
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { PinnedEntry } from "../../src/core/pinned/tree";
import type { SidebarState } from "../../src/core/sidebar/state";
import { render } from "./fake-channel";
import { spaceInUse } from "./states";

// ARC-68: a closed pinned entry keeps the favicon its tab last showed, at full
// strength; only the dot and the title's colour tell open from closed.
const ICON = "data:image/png;base64,QUJD";

/** Frame 1, with the closed "Calendar" entry given a kept favicon. */
function calendarWithIcon(): SidebarState {
  const state = spaceInUse();
  const calendar = state.pinned.children.find((node) => node.id === "calendar") as PinnedEntry;
  calendar.favIconUrl = ICON;
  return state;
}

/** The declarations of every rule whose selector is exactly `selector`. */
function rule(css: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return [...css.matchAll(new RegExp(`(?:^|[}\\s])${escaped}\\s*\\{([^}]*)\\}`, "g"))].map((m) => m[1]).join(";");
}

describe("a closed pinned entry", () => {
  it("shows its kept favicon, without the dot, with its title in grey", async () => {
    const { target } = await render(calendarWithIcon());

    const calendar = target.querySelector("[data-id='calendar']");
    expect(calendar?.classList).toContain("closed");
    expect(calendar?.querySelector<HTMLImageElement>("img.favicon")?.src).toBe(ICON);
    expect(calendar?.querySelector(".open-dot")).toBeNull();
  });

  it("shows the title's first letter when no favicon was kept", async () => {
    const { target } = await render(spaceInUse());

    expect(target.querySelector("[data-id='calendar'] img.favicon")).toBeNull();
    expect(target.querySelector("[data-id='calendar'] .favicon")?.textContent).toBe("C");
  });

  it("shows its favicon at full opacity, in the sidebar and in the mock-up", () => {
    for (const file of ["src/entrypoints/sidepanel/sidebar.css", "docs/design/sidebar.html"]) {
      const css = readFileSync(file, "utf8");
      expect(rule(css, ".entry.closed .title"), file).toMatch(/color:\s*var\(--text-closed\)/);
      expect(rule(css, ".entry.closed .favicon"), file).not.toMatch(/opacity/);
    }
  });

  it("is described in the design as keeping its favicon, with only the title in grey", () => {
    const design = readFileSync("docs/design/sidebar.md", "utf8");

    expect(design).not.toContain("title and favicon in grey");
    expect(design).toMatch(/\*\*Closed pinned entry:\*\*[^\n]*favicon[^\n]*full strength/);
  });
});
