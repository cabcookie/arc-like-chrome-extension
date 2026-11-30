import { Spaces } from "../../src/core/spaces/spaces";
import { Adoption } from "../../src/core/tabs/adoption";
import { FakeAdapter } from "./fake-browser";

/**
 * Adoption started on a fake browser with the Space Work, active, unless
 * `noSpace` is set.
 */
export async function adoptionStarted({
  adapter = new FakeAdapter(),
  noSpace = false,
  before = (() => {}) as (adapter: FakeAdapter) => void,
} = {}) {
  const spaces = new Spaces(adapter);
  await spaces.start();
  const work = noSpace ? undefined : await spaces.create({ name: "Work", color: "blue" });
  before(adapter);
  const adoption = new Adoption(adapter, spaces);
  await adoption.start();
  return { adapter, browser: adapter.browser.tabList, spaces, adoption, work: work! };
}

/** Lets the core's event handlers, and the adapter calls they make, run. */
export const settled = () => new Promise((done) => setTimeout(done, 0));
