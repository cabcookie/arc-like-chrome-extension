// The release channels (ARC-8, GENESIS.md "Releases and website"). Each
// channel is its own add-on, so a channel never updates into another
// (factory/decisions). Alpha and beta are signed unlisted and update from
// the website; stable is listed on addons.mozilla.org and updates from there.

/** Where the website lives (factory/CONFIG.md). */
export const SITE = "https://cabcookie.github.io/browse-like-with-arc";

export const CHANNELS = {
  alpha: {
    id: "browse-like-with-arc-alpha@cabcookie.github.io",
    update_url: `${SITE}/updates/alpha.json`,
  },
  beta: {
    id: "browse-like-with-arc-beta@cabcookie.github.io",
    update_url: `${SITE}/updates/beta.json`,
  },
  stable: { id: "browse-like-with-arc@cabcookie.github.io" },
};
