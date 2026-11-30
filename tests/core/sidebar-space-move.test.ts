import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter } from "./fake-browser";

/** A core with three Spaces in this order: Personal (active), Work, Club. */
async function threeSpaces(adapter = new FakeAdapter()) {
  const core = await startCore(adapter);
  const personal = core.spaces.active()!;
  const work = await core.spaces.create({ name: "Work", color: "green" });
  const club = await core.spaces.create({ name: "Club", color: "orange" });
  return { adapter, core, personal, work, club };
}

const names = (core: Awaited<ReturnType<typeof startCore>>) => core.spaces.list().map((s) => s.name);

// ARC-58, frames 13 and 14: the sidebar moves a Space to another place in the
// order with moveSpace, naming its index once it has moved (as ARC-45's moves do).
describe("moving a Space from the sidebar", () => {
  it("puts the Space at the index it names", async () => {
    const { adapter, core, club } = await threeSpaces();

    await adapter.send({ type: "moveSpace", spaceId: club.id, index: 0 });

    expect(names(core)).toEqual(["Club", "Personal", "Work"]);
  });

  it("moves a Space one place to the right", async () => {
    const { adapter, core, personal } = await threeSpaces();

    await adapter.send({ type: "moveSpace", spaceId: personal.id, index: 1 });

    expect(names(core)).toEqual(["Work", "Personal", "Club"]);
  });

  it("stores the order, so a restarted core shows it", async () => {
    const { adapter, club } = await threeSpaces();

    await adapter.send({ type: "moveSpace", spaceId: club.id, index: 0 });
    const after = await startCore(new FakeAdapter(adapter.browser));

    expect(names(after)).toEqual(["Club", "Personal", "Work"]);
  });

  it("makes the number keys follow the new order: the first key goes to the new first Space", async () => {
    const { adapter, core, club, work } = await threeSpaces();

    await adapter.send({ type: "moveSpace", spaceId: club.id, index: 0 });

    await adapter.browser.pressCommand("switch-space-1");
    expect(core.spaces.active()?.id).toBe(club.id);
    await adapter.browser.pressCommand("switch-space-3");
    expect(core.spaces.active()?.id).toBe(work.id);
  });

  it("keeps the active Space when it moves", async () => {
    const { adapter, core, personal } = await threeSpaces();

    await adapter.send({ type: "moveSpace", spaceId: personal.id, index: 2 });

    expect(core.spaces.active()?.id).toBe(personal.id);
  });

  it("refuses an index outside the Spaces, and an unknown Space, and changes nothing", async () => {
    const { adapter, core, club } = await threeSpaces();

    await expect(adapter.send({ type: "moveSpace", spaceId: club.id, index: 3 })).rejects.toThrow();
    await expect(adapter.send({ type: "moveSpace", spaceId: club.id, index: -1 })).rejects.toThrow();
    await expect(adapter.send({ type: "moveSpace", spaceId: "nobody", index: 0 })).rejects.toThrow();

    expect(names(core)).toEqual(["Personal", "Work", "Club"]);
  });

  it("ignores a moveSpace whose index is no whole number", async () => {
    const { adapter, core, club } = await threeSpaces();

    await adapter.send({ type: "moveSpace", spaceId: club.id, index: 0.5 });
    await adapter.send({ type: "moveSpace", spaceId: club.id, index: "0" });

    expect(names(core)).toEqual(["Personal", "Work", "Club"]);
  });
});
