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
    expect(core.spaces.active()).toEqual(work);
  });
});
