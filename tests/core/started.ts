import { Spaces } from "../../src/core/spaces/spaces";
import { FakeAdapter, OTHER_BOOKMARKS } from "./fake-browser";

/** A core whose Spaces have started on the given (by default a new) fake browser. */
export async function started(adapter = new FakeAdapter()) {
  const spaces = new Spaces(adapter);
  await spaces.start();
  const rootId = adapter.browser.children(OTHER_BOOKMARKS)[0]!.id;
  return { adapter, spaces, rootId };
}
