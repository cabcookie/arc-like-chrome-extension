import { STORAGE_KEY, type StoredSpaces } from "../../src/core/spaces/stored";
import { Spaces } from "../../src/core/spaces/spaces";
import { FakeAdapter } from "./fake-browser";

/** A core whose Spaces have started on the given (by default a new) fake browser. */
export async function started(adapter = new FakeAdapter()) {
  const spaces = new Spaces(adapter);
  await spaces.start();
  const { rootFolderId } = adapter.browser.storage.get(STORAGE_KEY) as StoredSpaces;
  return { adapter, spaces, rootId: rootFolderId! };
}
