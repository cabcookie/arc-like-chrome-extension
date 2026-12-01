import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// ARC-104: Firefox suspends the idle background script and primes its event
// listeners; the next event starts it again. Every listener the script adds
// while it starts takes over its primed one, and the event is delivered to
// it. A listener added only after an await is not there in time: Firefox
// drops its events and logs "listener not re-registered". Firefox starts with
// a short idle timeout, so it suspends the background script within seconds.
let firefox: Firefox;
let server: Server;
/** Sends the held page, which the server answers only when the test says so. */
let release: (() => void) | undefined;

beforeAll(async () => {
  server = createServer((request, response) => {
    response.setHeader("content-type", "text/html");
    const send = () => response.end(`<title>Woken ${request.url?.slice(1)}</title><p>Hello</p>`);
    if (request.url === "/held") release = send;
    else send();
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  firefox = await startFirefox({ preferences: { "extensions.background.idle.timeout": 1000 } });
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

type Space = { id: string; containerId: string };

/** Opens a tab in a container from the browser itself, so no extension page wakes the background script first. */
const openTabFromBrowser = (url: string, containerId: string) =>
  firefox.runPrivileged(`(() => {
    const win = Services.wm.getMostRecentWindow("navigator:browser");
    win.gBrowser.addTab(${JSON.stringify(url)}, {
      userContextId: ${Number(containerId.replace("firefox-container-", ""))},
      triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
    });
    return true;
  })()`);

it("handles a tab event that wakes the suspended background script, and Firefox drops no event", async () => {
  // The visited pages are recorded from the tab's load event only while the switch is on.
  await firefox.sendToCore({ type: "setExperimental", on: true });
  const work = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as Space;
  await firefox.switchToEmptySpace(work);
  // The tab opens and waits for its page; the background script goes idle meanwhile.
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/held`;
  await openTabFromBrowser(url, work.containerId);
  await expect.poll(() => release).toBeDefined();
  await firefox.waitForSuspend();

  // The page loads while the background script is suspended: its load event wakes it.
  release!();
  await expect.poll(() => firefox.backgroundState()).toBe("running");

  // The core records a visit only from a tab's load event; its start does not
  // record the pages of open tabs.
  const sidebar = await firefox.openSidebarPage();
  const visited = () =>
    sidebar
      .evaluate<Record<string, { pages: [string, string, number][] }>>(`browser.storage.local.get("visited:${work.id}")`)
      .then((stored) => stored[`visited:${work.id}`]?.pages.map(([page]) => page) ?? []);
  await expect.poll(visited).toContain(url);
  expect(firefox.log).not.toContain("not re-registered");
});
