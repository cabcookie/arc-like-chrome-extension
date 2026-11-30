import { flushSync, mount, tick, unmount } from "svelte";
import type { Report, SidebarChannel, SidebarReport, SidebarRequest } from "../../src/core/sidebar/channel";
import type { SidebarState } from "../../src/core/sidebar/state";
import App from "../../src/entrypoints/sidepanel/App.svelte";

/** The sidebar panel's channel with no core behind it: the test plays the core. */
export class FakeChannel implements SidebarChannel {
  sent: SidebarRequest[] = [];
  copied: string[] = [];
  /** What the core answers to each request; undefined unless set. */
  answer: (request: SidebarRequest) => unknown = () => undefined;
  private listener: ((state: SidebarState) => void) | undefined;
  private reportListener: Report | undefined;

  constructor(private readonly window = 1) {}

  async windowId(): Promise<number> {
    return this.window;
  }

  onState(listener: (state: SidebarState) => void): void {
    this.listener = listener;
  }

  onReport(listener: Report): void {
    this.reportListener = listener;
  }

  async send(request: SidebarRequest): Promise<unknown> {
    this.sent.push(request);
    return this.answer(request);
  }

  async copy(text: string): Promise<void> {
    this.copied.push(text);
  }

  /** The core sends a new state. */
  push(state: SidebarState): void {
    if (!this.listener) throw new Error("The sidebar listens for no state");
    this.listener(state);
    flushSync();
  }

  /** The core sends a report. */
  report(report: SidebarReport): void {
    if (!this.reportListener) throw new Error("The sidebar listens for no report");
    this.reportListener(report);
    flushSync();
  }
}

/** Lets promises settle and Svelte apply what they changed. */
export async function settle(): Promise<void> {
  await new Promise((done) => setTimeout(done, 0));
  await tick();
  flushSync();
}

/** Mounts the sidebar in the test's page and sends it a state. */
export async function render(state: SidebarState | undefined, { mac = true, windowId = 1 } = {}) {
  document.body.innerHTML = "";
  const target = document.createElement("div");
  document.body.append(target);
  const channel = new FakeChannel(windowId);
  const app = mount(App, { target, props: { channel, mac } });
  await settle();
  if (state) channel.push(state);
  await settle();
  const $ = <E extends Element = HTMLElement>(selector: string) => target.querySelector<E>(selector);
  const $$ = <E extends Element = HTMLElement>(selector: string) => [...target.querySelectorAll<E>(selector)];
  return { target, channel, $, $$, destroy: () => unmount(app) };
}

/** Clicks an element, as the user would. */
export function click(element: Element | null | undefined): void {
  if (!element) throw new Error("Nothing to click");
  (element as HTMLElement).click();
  flushSync();
}
