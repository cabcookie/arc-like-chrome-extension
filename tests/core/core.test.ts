import { describe, expect, it } from "vitest";
import { startCore } from "../../src/core/core";
import { FakeAdapter, OTHER_BOOKMARKS } from "./fake-browser";

describe("the core", () => {
  it("runs without a browser", () => {
    expect("browser" in globalThis).toBe(false);
    expect("chrome" in globalThis).toBe(false);
  });

  it("answers the sidebar's request for state through the adapter", async () => {
    const adapter = new FakeAdapter();
    startCore(adapter);

    await expect(adapter.send({ type: "getState" })).resolves.toEqual({
      name: "Browse-like-with-Arc",
    });
  });

  it("leaves messages it does not know unanswered", () => {
    const adapter = new FakeAdapter();
    startCore(adapter);

    expect(adapter.send({ type: "somethingElse" })).toBeUndefined();
    expect(adapter.send("not a message")).toBeUndefined();
  });

  it("starts its Spaces, so the root folder exists and Spaces can be created", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);

    expect(adapter.browser.children(OTHER_BOOKMARKS).map((n) => n.title)).toEqual(["Spaces"]);
    const work = await core.spaces.create({ name: "Work", color: "blue" });
    expect(core.spaces.list()).toContainEqual(work);
  });

  it("creates a Space when the sidebar asks, once its Spaces have started", async () => {
    const adapter = new FakeAdapter();
    const started = startCore(adapter);

    const space = await adapter.send({ type: "createSpace", name: "Work", color: "blue" });
    const core = await started;

    expect(space).toMatchObject({ name: "Work", color: "blue" });
    expect(core.spaces.list()).toContainEqual(space);
    expect(core.spaces.list()).toHaveLength(2);
  });

  it("leaves a createSpace message with a wrong name or colour unanswered", () => {
    const adapter = new FakeAdapter();
    startCore(adapter);

    expect(adapter.send({ type: "createSpace", name: 7, color: "blue" })).toBeUndefined();
    expect(adapter.send({ type: "createSpace", name: "Work", color: "mauve" })).toBeUndefined();
  });

  it("switches Space when the sidebar asks, hiding the other Space's tabs", async () => {
    const adapter = new FakeAdapter();
    const core = await startCore(adapter);
    const work = await core.spaces.create({ name: "Work", color: "blue" });
    const home = await core.spaces.create({ name: "Home", color: "green" });
    const tab = adapter.browser.tabs.add("https://work.example/", work.containerId);

    await adapter.send({ type: "switchSpace", spaceId: home.id });

    expect(core.spaces.active()?.id).toBe(home.id);
    expect(adapter.browser.tabVisibility.hiddenIds()).toEqual([tab.id]);
  });

  it("leaves a switchSpace message without a Space id unanswered", () => {
    const adapter = new FakeAdapter();
    startCore(adapter);

    expect(adapter.send({ type: "switchSpace", spaceId: 7 })).toBeUndefined();
  });
});
