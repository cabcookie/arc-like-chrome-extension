import { flushSync, tick } from "svelte";
import type { CommandBarChannel } from "../../src/command-bar/channel";
import type { CommandBarState } from "../../src/core/command-bar/messages";
import type { SearchTarget } from "../../src/core/visits/messages";
import type { SearchResult } from "../../src/core/visits/search";

/** The command bar's channel with no core behind it: the test plays the core. */
export class FakeBarChannel implements CommandBarChannel {
  state: CommandBarState = { on: true, space: "Work", engine: "DuckDuckGo" };
  /** Every search the bar asked for, oldest first. */
  searches: { query: string; limit: number }[] = [];
  /** Every result or text the bar asked to open, oldest first. */
  opened: SearchTarget[] = [];
  /** What the core answers to a query; nothing unless set. */
  answer: (query: string) => SearchResult[] | Promise<SearchResult[]> = () => [];

  async barState(): Promise<CommandBarState> {
    return { ...this.state };
  }

  async search(query: string, limit: number): Promise<SearchResult[]> {
    this.searches.push({ query, limit });
    return this.answer(query);
  }

  async open(target: SearchTarget): Promise<void> {
    this.opened.push(target);
  }
}

/** Lets promises settle and Svelte apply what they changed. */
export async function settle(): Promise<void> {
  await new Promise((done) => setTimeout(done, 0));
  await tick();
  flushSync();
}
