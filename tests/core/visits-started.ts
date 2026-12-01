import { Spaces } from "../../src/core/spaces/spaces";
import { VisitedPages, type VisitedOptions } from "../../src/core/visits/visited";
import { FakeAdapter } from "./fake-browser";

/**
 * The visited pages started on a fake browser with two Spaces, Work (active)
 * and Home, and a clock the test moves by hand.
 */
export async function visitsStarted({ adapter = new FakeAdapter(), options = {} as VisitedOptions } = {}) {
  const spaces = new Spaces(adapter);
  await spaces.start();
  const existing = spaces.list();
  const work = existing.find((s) => s.name === "Work") ?? (await spaces.create({ name: "Work", color: "blue" }));
  const home = existing.find((s) => s.name === "Home") ?? (await spaces.create({ name: "Home", color: "green" }));
  const clock = { now: 1_000 };
  const visited = new VisitedPages(adapter, spaces, { now: () => clock.now, ...options });
  await visited.start();
  return { adapter, visits: adapter.browser.visits, spaces, visited, work, home, clock };
}
