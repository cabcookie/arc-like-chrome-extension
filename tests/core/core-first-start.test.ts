import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

// ARC-33, with the owner's choice in ARC-24: the first Space after install is
// "Personal", in blue.
describe("the core's first start", () => {
  it("creates the Space \"Personal\" in blue, and makes it active, when there is no Space", async () => {
    const adapter = new FakeAdapter();

    const core = await startCore(adapter);

    expect(core.spaces.list()).toEqual([expect.objectContaining({ name: "Personal", color: "blue" })]);
    expect(core.spaces.active()).toMatchObject({ name: "Personal" });
  });

  it("creates no Space when one exists", async () => {
    const adapter = new FakeAdapter();
    const first = await startCore(adapter);
    await first.spaces.rename(first.spaces.list()[0]!.id, "Work");

    const again = await startCore(new FakeAdapter(adapter.browser));

    expect(again.spaces.list().map((space) => space.name)).toEqual(["Work"]);
  });
});
