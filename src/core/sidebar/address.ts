// The header's address field (ARC-33, ARC-50): the text the user types, read
// as the page the tab goes to. Only a web address or about:blank is ever
// navigated to; any other text that is not blank, such as words or a
// javascript: URL, becomes a search with the browser's default engine.

const WEB = /^https?:\/\//i;
const LOCAL_HOST = /^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?$/i;
/** A host name with a dot and a top-level domain of letters, and a port when given. */
const HOST_NAME = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d+)?$/i;

const href = (url: string): string | undefined => (URL.canParse(url) ? new URL(url).href : undefined);

/** The URL the address field's text names, or undefined when it reads as no address. */
export function addressToUrl(text: string): string | undefined {
  const typed = text.trim();
  if (typed === "" || /\s/.test(typed)) return undefined;
  if (typed === "about:blank") return typed;
  if (WEB.test(typed)) return href(typed);
  const host = typed.split(/[/?#]/, 1)[0] ?? "";
  if (LOCAL_HOST.test(host)) return href(`http://${typed}`);
  if (HOST_NAME.test(host)) return href(`https://${typed}`);
  return undefined;
}

/** Where the address field's text takes the tab: an address, a search, or nowhere. */
export type AddressTarget = { url: string } | { search: string };

/**
 * Where Enter on the address field's text takes the tab: the address the text
 * names, else a search for the trimmed text; undefined for blank text.
 */
export function addressTarget(text: string): AddressTarget | undefined {
  const url = addressToUrl(text);
  if (url !== undefined) return { url };
  const typed = text.trim();
  return typed === "" ? undefined : { search: typed };
}
