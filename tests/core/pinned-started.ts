import { Pinned } from "../../src/core/pinned/pinned";
import { FakeAdapter } from "./fake-browser";
import { started } from "./started";

/**
 * A core whose Spaces and pinned entries have started, with one active Space
 * "Work" unless the browser already holds Spaces.
 */
export async function pinnedStarted(adapter = new FakeAdapter()) {
  const { spaces, rootId } = await started(adapter);
  const pinned = new Pinned(adapter, spaces);
  if (spaces.list().length === 0) await spaces.create({ name: "Work", color: "blue" });
  await pinned.start();
  const space = spaces.active()!;
  const add = (title: string, url?: string, parentId = space.folderId) =>
    adapter.browser.add(parentId, title, url);
  return { adapter, browser: adapter.browser, spaces, pinned, rootId, space, add };
}

/** Firefox restarts, and a new core starts on the same browser. */
export function restartPinned(adapter: FakeAdapter) {
  adapter.browser.restart();
  return pinnedStarted(new FakeAdapter(adapter.browser));
}
