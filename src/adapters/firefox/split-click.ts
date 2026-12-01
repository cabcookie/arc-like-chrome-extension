// The click watch in every page (ARC-85; docs/spikes/split-pair.md): catches
// an Option+click on a web link before the page sees it, keeps the page where
// it is, and sends the link and the available area of the page's screen to
// the background script. It reads nothing else from the page and sends
// nothing anywhere else (GENESIS.md, principle 3). The core registers it only
// while the flag "split-pairs" is on. Firefox cannot keep a registered script
// out of private windows, so in one the script leaves every click alone: a
// private window's link never opens in a Space's container.

import { isSplitClick, splitLinkUrl } from "../../core/split-pair/click-filter";
import { SPLIT_LINK, type SplitLinkMessage } from "../../core/split-pair/messages";
import { firefox } from "./firefox";

/** The link the click is on: the nearest `<a href>` along the event's path, through open shadow roots. */
const linkOf = (event: MouseEvent): string | undefined => {
  for (const target of event.composedPath()) {
    if (target instanceof HTMLAnchorElement && target.href) return target.href;
  }
  return undefined;
};

/** Listens in the capture phase of the window, so the page's own handlers come after. */
export function watchSplitClicks(): void {
  if (firefox.extension.inIncognitoContext) return;
  window.addEventListener(
    "click",
    (event) => {
      if (!event.isTrusted || !isSplitClick(event)) return;
      const href = linkOf(event);
      const url = href === undefined ? undefined : splitLinkUrl(href);
      if (url === undefined) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      const { availLeft, availTop, availWidth, availHeight } = window.screen as Screen & {
        availLeft: number;
        availTop: number;
      };
      const message: SplitLinkMessage = {
        type: SPLIT_LINK,
        url,
        area: { left: availLeft, top: availTop, width: availWidth, height: availHeight },
      };
      firefox.runtime.sendMessage(message).catch(() => undefined);
    },
    true,
  );
}
