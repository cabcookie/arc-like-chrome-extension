import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// Requirement 9 (ARC-36): Firefox registers the nine commands that switch
// Spaces, with the default key of the platform the test runs on (ARC-15).
let firefox: Firefox;

beforeAll(async () => {
  firefox = await startFirefox();
});

afterAll(() => firefox?.close());

const modifier = { darwin: "MacCtrl", win32: "Alt" }[process.platform as string] ?? "Ctrl";

it("registers a command per Space position with this platform's default key", async () => {
  const page = await firefox.openSidebarPage();
  const commands = await page.evaluate<{ name: string; description: string; shortcut: string }[]>(
    "browser.commands.getAll()",
  );

  const spaceKeys = commands
    .filter((c) => c.name.startsWith("switch-space-"))
    .sort((a, b) => a.name.localeCompare(b.name));
  expect(spaceKeys).toEqual(
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => ({
      name: `switch-space-${n}`,
      description: `Switch to Space ${n}`,
      shortcut: `${modifier}+${n}`,
    })),
  );
});
