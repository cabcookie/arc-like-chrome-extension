// The header's address field (ARC-33): the text the user types, read as the
// page the tab goes to. Only a web address or about:blank is ever navigated
// to; any other text, such as words to search for or a javascript: URL, goes
// nowhere.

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
