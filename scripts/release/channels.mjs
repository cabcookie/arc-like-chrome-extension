// The release channels (ARC-8, GENESIS.md "Releases and website"). Each
// channel is its own add-on, so a channel never updates into another
// (factory/decisions). The alpha is unsigned and does not update on its own
// (ARC-66); the beta is signed unlisted and updates from the website; stable
// is listed on addons.mozilla.org and updates from there.
// Alpha and beta carry their stage in the add-on's name, since Firefox
// ignores version_name (ARC-27); stable keeps the plain name.

/** Where the website lives (factory/CONFIG.md). */
export const SITE = "https://cabcookie.github.io/browse-like-with-arc";

/** The add-on's name in stable and development builds. */
export const NAME = "Browse-like-with-Arc";

export const CHANNELS = {
  alpha: {
    name: `${NAME} Alpha`,
    id: "browse-like-with-arc-alpha@cabcookie.github.io",
  },
  beta: {
    name: `${NAME} Beta`,
    id: "browse-like-with-arc-beta@cabcookie.github.io",
    update_url: `${SITE}/updates/beta.json`,
  },
  stable: { name: NAME, id: "browse-like-with-arc@cabcookie.github.io" },
};
