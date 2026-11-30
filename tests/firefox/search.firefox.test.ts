import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, expect, it } from "vitest";
import { startFirefox, type Firefox } from "./harness";

// Requirement 6 (ARC-50): Enter on text in the address field that names no
// address runs a search with the user's default engine, in the same tab. The
// test makes a local engine Firefox's default, served on 127.0.0.1, so it
// makes no outside call; the extension only names the text and the tab.
let firefox: Firefox;
let server: Server;
const requests: string[] = [];

beforeAll(async () => {
  server = createServer((request, response) => {
    requests.push(request.url ?? "");
    response.setHeader("content-type", "text/html");
    response.end("<title>Results</title>");
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  firefox = await startFirefox();
});

afterAll(async () => {
  await firefox?.close();
  server?.close();
});

const origin = () => `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

/** Adds a search engine on the local server and makes it Firefox's default. */
const useLocalEngine = () =>
  firefox.runPrivileged(`(async () => {
    // Firefox ESR 140 has Services.search; later releases only the module.
    const search = Services.search ??
      ChromeUtils.importESModule("moz-src:///toolkit/components/search/SearchService.sys.mjs").SearchService;
    await search.init();
    const engine = await search.addUserEngine({
      name: "Local test engine",
      url: ${JSON.stringify(`${origin()}/search?q={searchTerms}`)},
    });
    await search.setDefault(engine, search.CHANGE_REASON?.UNKNOWN ?? Ci.nsISearchService.CHANGE_REASON_UNKNOWN);
    return (await search.getDefault()).name;
  })()`);

it("loads the default engine's results for \"firefox extensions\" in the tab", async () => {
  expect(await useLocalEngine()).toBe("Local test engine");
  const space = (await firefox.sendToCore({ type: "createSpace", name: "Work", color: "blue" })) as {
    id: string;
    containerId: string;
  };
  await firefox.switchToEmptySpace(space);
  const sidebar = await firefox.openSidebarPage();
  const start = `${origin()}/start`;
  const tab = await sidebar.evaluate<{ id: number }>(
    `browser.tabs.create({ url: ${JSON.stringify(start)}, cookieStoreId: ${JSON.stringify(space.containerId)} })`,
  );
  await expect.poll(() => requests).toContain("/start");

  await expect(firefox.sendToCore({ type: "navigateTab", tabId: tab.id, text: "firefox extensions" })).resolves.toBe(true);

  await expect.poll(() => requests).toContain("/search?q=firefox+extensions");
  await expect
    .poll(() => sidebar.evaluate<{ url: string }>(`browser.tabs.get(${tab.id})`).then((t) => t.url))
    .toBe(`${origin()}/search?q=firefox+extensions`);
});
