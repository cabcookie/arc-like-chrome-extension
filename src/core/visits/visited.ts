// Each Space's list of visited pages, for the command bar (requirement 10,
// ARC-52): the http and https pages its tabs finished loading, one row per
// URL, newest last. The extension keeps the list itself from the tabs it sees
// and never reads the browser's history. Each Space has its own key in
// storage.local, "visited:<Space id>", written whole after a change; a burst
// of visits is written once. Visits are recorded only while the experimental
// command bar is on, until the bar and its "Forget visited pages" ship; a list
// stays stored while it is off. Each row keeps the favicon its tab showed
// when the visit was recorded, only as a small data: image fitted as a pinned
// tab's is (ARC-100), stored once per distinct icon in the Space's key. A
// favicon the tab shows only after the visit was recorded goes to the row of
// the address the tab still shows (ARC-101); a burst of such favicons writes
// the Space's list at most once a second.

import type { BrowserAdapter } from "../adapter";
import { fitFavicon, isDataImage, keepable } from "../pinned/favicons";
import type { Spaces } from "../spaces/spaces";
import type { PageVisit, TabFavicon } from "./adapter";

export const VISITED_KEY_PREFIX = "visited:";
export const VISITED_VERSION = 1;
/** The most rows a Space keeps; the oldest go first. */
export const VISITED_CAP = 5_000;

/** A page visited in a Space, with the title and time of its latest visit. */
export interface VisitedPage {
  readonly url: string;
  readonly title: string;
  /** In milliseconds since the epoch. */
  readonly time: number;
  /** The favicon the tab showed when the visit was recorded, if any (ARC-100). */
  readonly favIconUrl?: string;
}

/** [url, title, time], and the index of its favicon in `icons` when it has one. */
type StoredPage = [string, string, number] | [string, string, number, number];

interface StoredVisited {
  version: typeof VISITED_VERSION;
  /** Oldest first. */
  pages: StoredPage[];
  /** Each distinct favicon the pages show, once; a list written before ARC-100 has none. */
  icons?: string[];
}

/** The fewest milliseconds between two writes of a Space's list for favicons that arrive late. */
export const LATE_FAVICON_WRITE_GAP = 1_000;

/** The most scaled-down favicons remembered by their source, so a site's large icon is scaled once. */
const FITTED_CACHE = 64;

export interface VisitedOptions {
  /**
   * The entry's name a bound tab shows as its title (ARC-76), if any: a title
   * equal to it is not the page's own, and the list keeps the title it knew.
   */
  shownName?: (tabId: number) => string | undefined;
  /** The page's own title the core kept for a tab that shows a pinned tab's name, if any (ARC-77). */
  ownTitle?: (tabId: number) => string | undefined;
  /** Whether visits are recorded now; always, without it. */
  recording?: () => boolean;
  /** The time now, in milliseconds since the epoch. */
  now?: () => number;
  /** The most rows a Space keeps. */
  cap?: number;
}

const WEB = /^https?:\/\//i;

export const visitedKey = (spaceId: string): string =>
  `${VISITED_KEY_PREFIX}${spaceId}`;

export class VisitedPages {
  /** Each Space's pages by URL, oldest first: Map keeps the order rows were last set. */
  private readonly pages = new Map<string, Map<string, VisitedPage>>();
  private readonly dirty = new Set<string>();
  private writing: Promise<void> = Promise.resolve();
  private readonly started: Promise<void>;
  private markStarted!: () => void;
  private isStarted = false;
  private readonly now: () => number;
  private readonly cap: number;
  private readonly heldListeners: ((held: boolean) => void)[] = [];
  private wasHeld = false;
  /** Over-cap favicons by source, with what fitting them gave. */
  private readonly fitted = new Map<string, string | undefined>();
  /** Spaces written for a late favicon less than a gap ago, and whether another waits to be written. */
  private readonly cooling = new Map<string, boolean>();

  /** Registers the visit listener at once; visits that come before start() are recorded after it. */
  constructor(
    private readonly adapter: Pick<
      BrowserAdapter,
      "storage" | "visits" | "images"
    >,
    private readonly spaces: Spaces,
    private readonly options: VisitedOptions = {},
  ) {
    this.now = options.now ?? Date.now;
    this.cap = options.cap ?? VISITED_CAP;
    this.started = new Promise((resolve) => (this.markStarted = resolve));
    adapter.visits.onVisited((visit) => {
      // The time is the visit's, not the start's.
      const time = this.now();
      if (this.isStarted) this.record(visit, time);
      else void this.started.then(() => this.record(visit, time));
    });
    adapter.visits.onFavicon((change) => {
      if (this.isStarted) this.lateFavicon(change);
      else void this.started.then(() => this.lateFavicon(change));
    });
    spaces.observe({
      activated: async () => {},
      deleting: (space) => this.forget(space.id),
    });
  }

  /** Reads every Space's list. Call once, after the Spaces have started. */
  async start(): Promise<void> {
    for (const space of this.spaces.list()) {
      const stored = (await this.adapter.storage.get(visitedKey(space.id))) as
        | Partial<StoredVisited>
        | undefined;
      if (stored?.version !== VISITED_VERSION || !Array.isArray(stored.pages))
        continue;
      const icons = Array.isArray(stored.icons) ? stored.icons : [];
      const pages = new Map<string, VisitedPage>();
      for (const [url, title, time, icon] of stored.pages) {
        const favIconUrl = icon === undefined ? undefined : icons[icon];
        pages.set(
          url,
          keepable(favIconUrl)
            ? { url, title, time, favIconUrl }
            : { url, title, time },
        );
      }
      this.pages.set(space.id, pages);
    }
    this.wasHeld = this.held();
    this.isStarted = true;
    this.markStarted();
  }

  /** Whether any Space's list holds a page. */
  held(): boolean {
    for (const pages of this.pages.values()) if (pages.size > 0) return true;
    return false;
  }

  /** Registers a listener for held() changing, after start(). */
  onHeldChange(listener: (held: boolean) => void): void {
    this.heldListeners.push(listener);
  }

  /** The Space's visited pages, newest first. A row is never changed in place, so the search keeps what it learnt of it. */
  list(spaceId: string): VisitedPage[] {
    return [...(this.pages.get(spaceId)?.values() ?? [])].reverse();
  }

  /** Forgets every Space's visited pages. */
  async forgetAll(): Promise<void> {
    await this.started;
    const spaceIds = new Set([
      ...this.pages.keys(),
      ...this.spaces.list().map((space) => space.id),
    ]);
    this.pages.clear();
    this.heldMayChange();
    for (const spaceId of spaceIds) this.save(spaceId);
    await this.written();
  }

  /** Resolves once every change so far is in storage. */
  async written(): Promise<void> {
    await this.started;
    // A write may queue another while it runs.
    let last: Promise<void> | undefined;
    while (last !== this.writing) {
      last = this.writing;
      await last;
    }
  }

  private record(visit: PageVisit, time: number): void {
    if (this.options.recording?.() === false) return;
    if (
      visit.private ||
      !WEB.test(visit.url) ||
      visit.containerId === undefined
    )
      return;
    const space = this.spaceOf(visit.containerId);
    if (!space) return;
    let pages = this.pages.get(space.id);
    if (!pages) this.pages.set(space.id, (pages = new Map()));
    const known = pages.get(visit.url);
    const ownTitle = visit.title !== this.options.shownName?.(visit.tabId);
    const title = ownTitle
      ? visit.title
      : (this.options.ownTitle?.(visit.tabId) ?? known?.title ?? "");
    const shown = this.shownIcon(visit.favIconUrl);
    const favIconUrl = shown ?? known?.favIconUrl;
    const page: VisitedPage =
      favIconUrl === undefined
        ? { url: visit.url, title, time }
        : { url: visit.url, title, time, favIconUrl };
    pages.delete(visit.url);
    pages.set(visit.url, page);
    for (const url of pages.keys()) {
      if (pages.size <= this.cap) break;
      pages.delete(url);
    }
    this.heldMayChange();
    this.save(space.id);
    if (
      shown === undefined &&
      isDataImage(visit.favIconUrl) &&
      !this.fitted.has(visit.favIconUrl)
    ) {
      this.fitLater(space.id, page, visit.favIconUrl, false);
    }
  }

  /** Gives a favicon the tab shows after its visit was recorded to the row of the address it still shows. */
  private lateFavicon(change: TabFavicon): void {
    if (this.options.recording?.() === false || change.private) return;
    const space = this.spaceOf(change.containerId);
    const page = space && this.pages.get(space.id)?.get(change.url);
    if (!space || !page) return;
    const shown = this.shownIcon(change.favIconUrl);
    if (shown !== undefined) this.setIcon(space.id, page, shown, true);
    else if (
      isDataImage(change.favIconUrl) &&
      !this.fitted.has(change.favIconUrl)
    )
      this.fitLater(space.id, page, change.favIconUrl, true);
  }

  private spaceOf(containerId: string | undefined) {
    if (containerId === undefined) return undefined;
    return this.spaces.list().find((s) => s.containerId === containerId);
  }

  /** Gives the row a favicon; setting a present key keeps the row's place in the list. */
  private setIcon(
    spaceId: string,
    page: VisitedPage,
    icon: string,
    late: boolean,
  ): void {
    if (page.favIconUrl === icon) return;
    this.pages.get(spaceId)!.set(page.url, { ...page, favIconUrl: icon });
    if (late) this.saveSoon(spaceId);
    else this.save(spaceId);
  }

  /** The favicon to keep for a tab's, when it fits the cap now or was fitted before. */
  private shownIcon(source: string | undefined): string | undefined {
    if (keepable(source)) return source;
    return source === undefined ? undefined : this.fitted.get(source);
  }

  /** Scales an over-cap favicon down, then gives it to the page's row if the row is still the same. */
  private fitLater(
    spaceId: string,
    page: VisitedPage,
    source: string,
    late: boolean,
  ): void {
    this.writing = this.writing
      .catch(() => undefined)
      .then(async () => {
        const icon = await fitFavicon(this.adapter.images, source);
        this.fitted.set(source, icon);
        if (this.fitted.size > FITTED_CACHE)
          this.fitted.delete(this.fitted.keys().next().value!);
        const pages = this.pages.get(spaceId);
        if (icon === undefined || pages?.get(page.url) !== page) return;
        this.setIcon(spaceId, page, icon, late);
      });
  }

  private async forget(spaceId: string): Promise<void> {
    await this.started;
    this.pages.delete(spaceId);
    this.heldMayChange();
    this.save(spaceId);
    await this.written();
  }

  private heldMayChange(): void {
    const held = this.held();
    if (held === this.wasHeld) return;
    this.wasHeld = held;
    for (const listener of this.heldListeners) listener(held);
  }

  /** Writes the Space's list now, unless it was written for a late favicon less than a gap ago; then once the gap is over. */
  private saveSoon(spaceId: string): void {
    if (this.cooling.has(spaceId)) {
      this.cooling.set(spaceId, true);
      return;
    }
    this.save(spaceId);
    this.cooling.set(spaceId, false);
    const cool = () =>
      setTimeout(() => {
        if (!this.cooling.get(spaceId)) {
          this.cooling.delete(spaceId);
          return;
        }
        this.cooling.set(spaceId, false);
        this.save(spaceId);
        cool();
      }, LATE_FAVICON_WRITE_GAP);
    cool();
  }

  /** Writes the Space's list as it is when the write runs; a Space with none has its key removed. */
  private save(spaceId: string): void {
    if (this.dirty.has(spaceId)) return;
    this.dirty.add(spaceId);
    this.writing = this.writing
      .catch(() => undefined)
      .then(() => {
        this.dirty.delete(spaceId);
        const pages = this.pages.get(spaceId);
        if (!pages) return this.adapter.storage.remove(visitedKey(spaceId));
        const icons = new Map<string, number>();
        const stored: StoredVisited = {
          version: VISITED_VERSION,
          pages: [...pages.values()].map(
            ({ url, title, time, favIconUrl }): StoredPage => {
              if (favIconUrl === undefined) return [url, title, time];
              let icon = icons.get(favIconUrl);
              if (icon === undefined)
                icons.set(favIconUrl, (icon = icons.size));
              return [url, title, time, icon];
            },
          ),
        };
        if (icons.size > 0) stored.icons = [...icons.keys()];
        return this.adapter.storage.set(visitedKey(spaceId), stored);
      });
  }
}
