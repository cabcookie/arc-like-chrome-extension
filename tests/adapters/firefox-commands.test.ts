import { beforeEach, describe, expect, it, vi } from "vitest";

// The Firefox adapter's commands, with the `browser` object replaced by mocks.
const browser = vi.hoisted(() => ({
  commands: { onCommand: { addListener: vi.fn() } },
}));

vi.mock("wxt/browser", () => ({ browser }));

const { FirefoxAdapter } = await import("../../src/adapters/firefox/adapter");

beforeEach(() => vi.resetAllMocks());

describe("the Firefox adapter's commands", () => {
  const pressed = () => browser.commands.onCommand.addListener.mock.calls[0]![0] as (name: string) => void;

  it("hands every command Firefox fires to the listener by its name", () => {
    const listener = vi.fn();
    new FirefoxAdapter().commands.onCommand(listener);

    pressed()("switch-space-3");

    expect(listener).toHaveBeenCalledWith("switch-space-3");
  });

  it("logs a listener's failure instead of leaving it unhandled", async () => {
    const error = new Error("no such Space");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    new FirefoxAdapter().commands.onCommand(() => Promise.reject(error));

    pressed()("switch-space-1");
    await new Promise((done) => setTimeout(done, 0));

    expect(log).toHaveBeenCalledWith(expect.stringContaining("switch-space-1"), error);
    log.mockRestore();
  });
});
