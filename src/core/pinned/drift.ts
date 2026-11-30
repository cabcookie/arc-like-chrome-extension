// Drift (GENESIS.md, requirement 4): a bound tab that shows another page than
// its pinned entry's. A redirect while a page loads is no drift: only another
// origin, path or query counts, with http and https taken as one, and the
// fragment and a trailing slash left out. The query names the page in many web
// apps (a video's ?v=, a document's ?id=), so it counts.

/** What two URLs must share for the tab not to have drifted, or undefined for a URL that cannot be read. */
function page(url: string): string | undefined {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return undefined;
  }
  const web = parsed.protocol === "http:" || parsed.protocol === "https:";
  // URL drops a scheme's default port, so http://x/ and https://x:443/ both
  // come out with the default port and match.
  const port = parsed.port || (web ? "default" : "");
  const scheme = web ? "web:" : parsed.protocol;
  const path = parsed.pathname.length > 1 ? parsed.pathname.replace(/\/$/, "") : parsed.pathname;
  return `${scheme}//${parsed.hostname}:${port}${path}${parsed.search}`;
}

/** Whether a bound tab showing `tabUrl` has drifted from its entry's `entryUrl`. */
export function drifted(entryUrl: string, tabUrl: string): boolean {
  if (entryUrl === tabUrl) return false;
  const entry = page(entryUrl);
  const tab = page(tabUrl);
  return entry === undefined || tab === undefined ? true : entry !== tab;
}
