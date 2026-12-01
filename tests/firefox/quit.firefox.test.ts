import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, afterEach, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";
import { checkCleanExit } from "./quit";

// ARC-90: Firefox quits cleanly with the extension installed. Each test sets
// up a typical profile (two Spaces with pinned pages, some of them open, so
// the tab-name script runs in their pages, temporary tabs, the sidebar open,
// the experimental switch off or on), quits Firefox as the user does, and fails
// when Firefox exits with another code than 0, by a signal, or leaves a crash
// report in the profile.
let server: Server;
let origin: string;
let firefox: Firefox | undefined;

beforeAll(async () => {
  server = createServer((request, response) => {
    response.setHeader("Content-Type", "text/html");
    response.end(
      `<!doctype html><html><head><title>${request.url}</title></head>` +
        `<body><a id="link" href="/linked" style="font-size: 40px">Linked page</a></body></html>`,
    );
  });
  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(async () => {
  await firefox?.close();
  firefox = undefined;
});

afterAll(() => server?.close());

interface Space {
  id: string;
  containerId: string;
  folderId: string;
}

/** Starts Firefox with two Spaces, their pinned pages, temporary tabs and the sidebar open. */
async function typicalProfile({ experimental }: { experimental: boolean }): Promise<Firefox> {
  const started = await startFirefox();
  firefox = started;
  const sidebar = await started.openSidebarPage();
  await started.sendToCore({ type: "setExperimental", on: experimental });
  for (const name of ["Work", "Home"]) {
    const space = (await started.sendToCore({ type: "createSpace", name, color: "blue" })) as Space;
    await started.switchToEmptySpace(space);
    for (const page of ["first", "second", "closed"]) {
      const entry = await sidebar.evaluate<{ id: string }>(
        `browser.bookmarks.create({ parentId: ${JSON.stringify(space.folderId)}, title: "${name} ${page}", url: "${origin}/${name}/${page}" })`,
      );
      if (page !== "closed") await started.sendToCore({ type: "openEntry", entryId: entry.id });
    }
    await started.openTabIn(`${origin}/${name}/temporary`, space.containerId);
  }
  await started.openSidebar();
  return started;
}

it("quits cleanly with the experimental switch off", async () => {
  const running = await typicalProfile({ experimental: false });

  const result = await running.quit();

  expect(() => checkCleanExit(result)).not.toThrow();
});

it("quits cleanly with the experimental switch on and a split pair open", async () => {
  const running = await typicalProfile({ experimental: true });
  const space = (await running.sendToCore({ type: "createSpace", name: "Split", color: "green" })) as Space;
  await running.switchToEmptySpace(space);
  const page = await running.openTabIn(`${origin}/split`, space.containerId);
  await page.click("#link", { alt: true });
  await expect.poll(() => running.runPrivileged<number>(`[...Services.wm.getEnumerator("navigator:browser")].length`)).toBe(2);

  const result = await running.quit();

  expect(() => checkCleanExit(result)).not.toThrow();
});

it("quits cleanly on Ctrl+Q", async () => {
  const running = await typicalProfile({ experimental: true });

  const result = await running.quit({ shortcut: true });

  expect(() => checkCleanExit(result)).not.toThrow();
});

it("reports a Firefox that hangs on quit instead of waiting for it", async () => {
  const running = await startFirefox();
  firefox = running;
  // A shutdown blocker that never lets go, as a hang on quit does.
  await running.runPrivileged(`(() => {
    const { AsyncShutdown } = ChromeUtils.importESModule("resource://gre/modules/AsyncShutdown.sys.mjs");
    AsyncShutdown.profileBeforeChange.addBlocker("ARC-90: a test's hang", () => new Promise(() => {}));
    return true;
  })()`);

  const result = await running.quit({ timeoutMs: 5_000 });

  expect(result.hungFor).toBe(5_000);
  expect(() => checkCleanExit(result)).toThrow(/did not exit within 5 s/);
});
