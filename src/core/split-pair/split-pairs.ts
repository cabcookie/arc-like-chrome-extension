// Split pairs in the core (ARC-85, requirement 5, step 1): an Option+click on
// a link opens it in a second window of the same Space, tiled beside the
// first, while the experimental flag "split-pairs" is on. A pair ends when
// one of its windows closes. The pairs are kept in storage.session, so they
// outlive a suspended background script but not a restart of Firefox (ARC-87).

import type { StorageAdapter } from "../adapter";
import type { ExperimentalFlags } from "../experimental/flags";
import type { Spaces } from "../spaces/spaces";
import type { LinkClick, SplitPairAdapter } from "./adapter";
import { readPairs, writePairs } from "./stored";
import { planSplit, type Pair } from "./tiling";

export const SPLIT_PAIRS_FEATURE = "split-pairs";

export class SplitPairs {
  private pairs: Pair[] = [];
  private readonly listeners: (() => void)[] = [];

  constructor(
    private readonly adapter: SplitPairAdapter,
    private readonly spaces: Spaces,
    private readonly flags: ExperimentalFlags,
    private readonly session: StorageAdapter,
  ) {
    adapter.onWindowRemoved((windowId) => {
      const before = this.pairs.length;
      this.pairs = this.pairs.filter((pair) => pair.left !== windowId && pair.right !== windowId);
      if (this.pairs.length !== before) this.changed();
    });
  }

  /**
   * Reads the pairs an earlier start of the background script kept, without
   * those whose window closed while it was stopped. Call once.
   */
  async start(): Promise<void> {
    const stored = await readPairs(this.session);
    const open = await Promise.all(stored.map((pair) => this.windowsExist(pair)));
    this.pairs = stored.filter((_, index) => open[index]);
    await this.save();
  }

  /**
   * Runs the click watch in pages while the flag is on, and stops it while it
   * is off. A browser that refuses it leaves Option+click to Firefox.
   */
  async watch(): Promise<void> {
    await this.adapter.watchClicks(this.flags.isOn(SPLIT_PAIRS_FEATURE)).catch(() => undefined);
  }

  /**
   * Opens the clicked link beside its page: in the pair's other window when
   * the clicked window belongs to a pair, else in a new window that makes a
   * pair with it. Both windows take their halves of the clicked page's screen.
   */
  async open(click: LinkClick): Promise<void> {
    // A private window's link never opens in a Space's container.
    if (!this.flags.isOn(SPLIT_PAIRS_FEATURE) || click.tab.private) return;
    const containerId = this.containerFor(click.tab.containerId);
    if (!containerId) return;
    const windowId = click.tab.windowId;
    const plan = planSplit(this.pairs, windowId, click.area);
    const opened =
      plan.open === "window"
        ? this.adapter.openWindow(click.url, containerId, plan.window).then((id) => {
            this.pairs.push({ left: windowId, right: id });
            return this.save();
          })
        : this.adapter.openTab(plan.windowId, click.url, containerId);
    // Placing never stops the link from opening: Wayland lets no window be placed.
    const placed = plan.place.map(({ windowId: id, bounds }) => this.adapter.place(id, bounds).catch(() => undefined));
    await Promise.all([opened, ...placed]);
  }

  /** The pair the window is in, if any. */
  pairOf(windowId: number): Pair | undefined {
    const pair = this.pairs.find((p) => p.left === windowId || p.right === windowId);
    return pair && { ...pair };
  }

  /** The windows of every split pair, for the sidebar's menus (ARC-96). */
  windows(): number[] {
    return this.pairs.flatMap(({ left, right }) => [left, right]);
  }

  /** Calls the listener whenever a pair forms or ends. */
  onChange(listener: () => void): void {
    this.listeners.push(listener);
  }

  /** Keeps two windows as a pair, in place of every pair either was in (ARC-93). */
  async remember(pair: Pair): Promise<void> {
    const ids = [pair.left, pair.right];
    this.pairs = this.pairs.filter((p) => !ids.includes(p.left) && !ids.includes(p.right));
    this.pairs.push({ ...pair });
    await this.save();
  }

  private async windowsExist({ left, right }: Pair): Promise<boolean> {
    const [l, r] = await Promise.all([this.adapter.windowExists(left), this.adapter.windowExists(right)]);
    return l && r;
  }

  private save(): Promise<void> {
    this.changed();
    return writePairs(this.session, this.pairs);
  }

  private changed(): void {
    for (const listener of this.listeners) listener();
  }

  /** The container of the clicked tab's Space, or of the active Space when the tab is in none. */
  private containerFor(tabContainerId: string): string | undefined {
    const own = this.spaces.list().find((space) => space.containerId === tabContainerId);
    return (own ?? this.spaces.active())?.containerId;
  }
}
