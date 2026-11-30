import type { ShownName, TabTitleAdapter } from "../../src/core/adapter";
import type { FakeBrowser } from "./fake-browser";

/**
 * The script in a bound tab's page that shows its entry's name (ARC-76), as
 * the fake browser plays it: the tab's title becomes the name and Firefox
 * reports it, and a restore gives the page's own title back. A new page in
 * the tab has no script and shows its own title.
 */
export class FakeTabTitles {
  /** The name each tab's page shows, by tab id. */
  shown = new Map<number, string>();
  /** Every call the extension made, oldest first. */
  calls: { op: "name" | "restore"; tabId: number; name?: string }[] = [];
  /** While set, a restore waits for it, as a script in a busy page does. */
  restoreGate: Promise<void> | undefined;
  /** The page's own title of each tab that shows a name. */
  private pageTitles = new Map<number, string | undefined>();

  constructor(private readonly browser: FakeBrowser) {}

  async name(tabId: number, name: string, ownTitle?: string): Promise<void> {
    this.calls.push({ op: "name", tabId, name });
    const tab = this.browser.tabs.open.get(tabId);
    // Firefox runs no script in its own pages: the tab keeps its title.
    if (!tab || !/^https?:/.test(tab.url ?? "")) return;
    // A page that shows the name with no script state (the extension reloaded) takes the kept title.
    if (!this.shown.has(tabId)) this.pageTitles.set(tabId, tab.title === name ? (ownTitle ?? tab.title) : tab.title);
    this.shown.set(tabId, name);
    this.browser.tabs.retitle(tabId, name);
  }

  async restore(tabId: number, shown?: ShownName): Promise<void> {
    this.calls.push({ op: "restore", tabId });
    await this.restoreGate;
    const tab = this.browser.tabs.open.get(tabId);
    // A page with no script state (the extension reloaded) that shows the name gets the kept title.
    if (!this.shown.has(tabId) && shown && tab?.title === shown.name) this.browser.tabs.retitle(tabId, shown.ownTitle);
    if (!this.shown.delete(tabId) || !tab) return;
    const title = this.pageTitles.get(tabId);
    if (title !== undefined) this.browser.tabs.retitle(tabId, title);
  }

  /**
   * The extension reloaded: Firefox drops the old scripts' state, and each
   * page keeps the title it shows, the name included.
   */
  extensionReloaded(): void {
    this.shown.clear();
    this.pageTitles.clear();
  }

  /** A new page loaded in the tab: it has no script, so it shows its own title. */
  loaded(tabId: number): void {
    this.shown.delete(tabId);
    this.pageTitles.delete(tabId);
  }
}

export class FakeTabTitlesAdapter implements TabTitleAdapter {
  constructor(private readonly browser: FakeBrowser) {}

  name(tabId: number, name: string, ownTitle?: string): Promise<void> {
    return this.browser.tabTitles.name(tabId, name, ownTitle);
  }

  restore(tabId: number, shown?: ShownName): Promise<void> {
    return this.browser.tabTitles.restore(tabId, shown);
  }
}
