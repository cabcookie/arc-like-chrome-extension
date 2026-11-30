// How the sidebar shows addresses, favicons and Space colours (ARC-33).

import type { SpaceColor } from "../../core/adapter";

/** Pages that show no address of their own: the header leaves its field empty. */
const BLANK_PAGES = new Set(["about:blank", "about:newtab", "about:home", "about:privatebrowsing"]);

/** The address as the header shows it while the user is not editing: no scheme, no lone slash. */
export function shownAddress(url: string | undefined): string {
  if (url === undefined || BLANK_PAGES.has(url)) return "";
  const web = /^https?:\/\//i.exec(url);
  if (!web) return url;
  const rest = url.slice(web[0].length);
  return rest.endsWith("/") && rest.indexOf("/") === rest.length - 1 ? rest.slice(0, -1) : rest;
}

/** The address the user edits: the full URL, or nothing on a page without one. */
export function editedAddress(url: string | undefined): string {
  return url === undefined || BLANK_PAGES.has(url) ? "" : url;
}

/**
 * The favicon the sidebar may show. Only a data: image is shown, the tab's
 * own or the one the core kept for a closed pinned entry (ARC-68): loading a
 * favicon from the web would be a network call of the extension's own,
 * outside every Space's container (principles 2, 3).
 */
export function shownFavicon(url: string | undefined): string | undefined {
  return url?.startsWith("data:image/") ? url : undefined;
}

/** Firefox's container colours, which the Space icons take. */
export const SPACE_COLOR_VALUES: Record<SpaceColor, string> = {
  blue: "#37adff",
  turquoise: "#00c79a",
  green: "#51cd00",
  yellow: "#ffcb00",
  orange: "#ff9f00",
  red: "#ff613d",
  pink: "#ff4bda",
  purple: "#af51f5",
  toolbar: "#8f8f9d",
};
