import { describe, expect, it } from "vitest";
import type { BrowserAdapter, MessageHandler } from "../../src/core/adapter";
import { startCore } from "../../src/core/core";

/** An adapter with no browser behind it: it hands messages to the core by hand. */
class FakeAdapter implements BrowserAdapter {
  private handler: MessageHandler | undefined;

  onMessage(handler: MessageHandler): void {
    this.handler = handler;
  }

  send(message: unknown): ReturnType<MessageHandler> {
    if (!this.handler) throw new Error("The core registered no message handler");
    return this.handler(message);
  }
}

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
});
