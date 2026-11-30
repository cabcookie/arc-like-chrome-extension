import { Spaces } from "../../src/core/spaces/spaces";
import { TemporaryTabs, type BoundTabIds } from "../../src/core/tabs/temporary";
import { FakeAdapter } from "./fake-browser";

/**
 * Temporary tabs started on a fake browser with two Spaces, Work (active) and
 * Home, and the given bound tabs.
 */
export async function tabsStarted({
  adapter = new FakeAdapter(),
  bound = new Set<number>() as BoundTabIds,
  before = (() => {}) as (adapter: FakeAdapter) => void,
} = {}) {
  const spaces = new Spaces(adapter);
  await spaces.start();
  const work = await spaces.create({ name: "Work", color: "blue" });
  const home = await spaces.create({ name: "Home", color: "green" });
  before(adapter);
  const tabs = new TemporaryTabs(adapter, spaces, bound);
  await tabs.start();
  return { adapter, browser: adapter.browser.tabList, spaces, tabs, work, home };
}

/** Lets the core's event handlers run. */
export const settled = () => new Promise((done) => setTimeout(done, 0));
