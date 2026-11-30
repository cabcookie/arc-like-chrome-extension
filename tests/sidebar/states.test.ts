// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { render } from "./fake-channel";
import { freshInstall, spaceInUse } from "./states";

// ARC-33: the sidebar keeps no state of its own; it shows what the core sends.
describe("the sidebar", () => {
  it("shows a fresh install's empty state (frame 2)", async () => {
    const { $, $$ } = await render(freshInstall());

    expect($(".empty-state h2")?.textContent).toBe("Nothing pinned yet");
    expect($(".empty-state p")?.textContent).toBe(
      "Press ⌘D on a tab to pin it here. Pinned tabs stay when you close them.",
    );
    expect($("[role='tree']")).toBeNull();
    expect($(".space-name")?.textContent).toBe("Personal");
    expect($$("nav .space:not(.add)")).toHaveLength(1);
  });

  it("says Ctrl+D outside the Mac", async () => {
    const { $ } = await render(freshInstall(), { mac: false });

    expect($(".empty-state kbd")?.textContent).toBe("Ctrl+D");
  });

  it("shows each new state the core sends", async () => {
    const { $, channel } = await render(freshInstall());

    channel.push(spaceInUse());

    expect($(".space-name")?.textContent).toBe("Work");
    expect($(".empty-state")).toBeNull();
  });

  it("shows nothing until the core sent its state", async () => {
    const { target } = await render(undefined);

    expect(target.querySelector(".sidebar")).toBeNull();
  });
});
