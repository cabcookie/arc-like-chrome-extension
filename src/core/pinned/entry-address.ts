// The address of a pinned tab, as the user types it into the Edit pinned tab
// card (ARC-72, choice 22 of the mock-up approved in ARC-70). A pinned tab
// takes only an address a tab can open: http or https. An address without a
// scheme gets https://; anything else, such as a space inside it, a
// javascript: or a file: address, is no address.

const SCHEME = /^[a-z][a-z0-9+.-]*:/i;
/** A web address as typed: http or https, two slashes, then the host. */
const WEB = /^https?:\/\/[^/\\]/i;
/** A host and a port, such as localhost:3000, which reads like a scheme but is none. */
const HOST_AND_PORT = /^[^\s/:?#]+:\d+(?:[/?#]|$)/;

/** The URL a pinned tab takes for the typed text, or undefined when the text is no web address. */
export function pinnedAddress(text: string): string | undefined {
  const typed = text.trim();
  if (typed === "" || /\s/.test(typed)) return undefined;
  const withScheme = SCHEME.test(typed) && !HOST_AND_PORT.test(typed) ? typed : `https://${typed}`;
  if (!WEB.test(withScheme) || !URL.canParse(withScheme)) return undefined;
  const url = new URL(withScheme);
  return url.hostname === "" ? undefined : url.href;
}

