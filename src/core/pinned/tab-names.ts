// A pinned tab's name (ARC-76, approved in ARC-75): while a bound tab is on
// its pinned page, it shows its entry's name as its title, in Firefox's
// Ctrl+Tab panel, the tab strip and the window title. Once it drifts, or its
// entry is unpinned, the page's own title comes back. The core decides when;
// the adapter's script in the page does it (docs/spikes/tab-titles.md).

import type { TabTitleAdapter } from "../adapter";
import { drifted } from "./drift";

/** A bound tab as the browser reports it. */
export interface NamedTab {
  id: number;
  url: string | undefined;
  title?: string;
}

/** An entry: its name and its pinned page. */
export interface NamedEntry {
  title: string;
  url: string;
}

/**
 * Sends a call to a tab's page without waiting for it: a busy page may answer
 * late or never, and nothing else may wait on it. A refused script (a page
 * Firefox keeps scripts out of, a tab that closed) needs nothing more.
 */
const send = (call: Promise<void>): void => void call.catch(() => undefined);

/**
 * Only a web page shows a name. Firefox keeps scripts out of its own pages,
 * but Firefox 140 ESR runs them in about:blank, so the core never asks.
 */
const isWebPage = (url: string): boolean => /^https?:/i.test(url);

export class TabNames {
  /** The name each tab was asked to show, by tab id. */
  private readonly names = new Map<number, string>();

  constructor(private readonly adapter: TabTitleAdapter) {}

  /** The name the tab was asked to show, if any: a title equal to it is no page's own title. */
  shownIn(tabId: number): string | undefined {
    return this.names.get(tabId);
  }

  /**
   * Brings a bound tab's title in line with its entry: the name while the tab
   * is on the entry's page, the page's own title otherwise. A tab that shows
   * the name already is left alone; a new page in it, whose title is not the
   * name, gets it again. With no title given (a renamed entry), only a new
   * name is sent. `ownTitle` is the page's own title the core kept: a page
   * that shows the name from before an extension reload gets it back on a
   * restore (ARC-77).
   */
  show(tab: NamedTab, entry: NamedEntry | undefined, ownTitle?: string): void {
    if (!entry || tab.url === undefined || !isWebPage(tab.url) || drifted(entry.url, tab.url)) {
      return this.release(tab.id);
    }
    const asked = this.names.get(tab.id);
    if (asked === entry.title && (tab.title === undefined || tab.title === entry.title)) return;
    this.names.set(tab.id, entry.title);
    send(this.adapter.name(tab.id, entry.title, ownTitle));
  }

  /**
   * At the core's start: a bound tab whose title is its entry's name may show
   * it from before an extension reload or update (ARC-77), with no script
   * state left in its page. Off its entry's page, it gets the kept title
   * back; on it, it shows the name as any bound tab does.
   */
  started(tab: NamedTab, entry: NamedEntry | undefined, ownTitle: string | undefined): void {
    const fromBefore =
      entry !== undefined && tab.title === entry.title && ownTitle !== undefined && ownTitle !== entry.title;
    if (fromBefore && tab.url !== undefined && drifted(entry.url, tab.url)) {
      send(this.adapter.restore(tab.id, { name: entry.title, ownTitle }));
      return;
    }
    this.show(tab, entry, ownTitle);
  }

  /** Gives a tab that shows a name its page's own title back. */
  release(tabId: number): void {
    if (this.names.delete(tabId)) send(this.adapter.restore(tabId));
  }

  /** Forgets a tab that closed: there is no page left to restore. */
  forget(tabId: number): void {
    this.names.delete(tabId);
  }
}
