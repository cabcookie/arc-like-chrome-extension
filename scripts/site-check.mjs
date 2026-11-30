// Checks that the website in site/ loads nothing from another origin (ARC-7):
// no outside script, stylesheet or font. GENESIS.md: no tracking, no
// third-party scripts. The site is plain HTML and CSS, so the files in site/
// are the built site.
import { readdirSync, readFileSync } from "node:fs";
import { extname, join, sep } from "node:path";

/** A url with a scheme (`https:`) or a protocol-relative one (`//host`). */
const OUTSIDE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
const isOutside = (url) => OUTSIDE.test(url) && !/^data:/i.test(url);

/** All matches of `regex` with `pick(match)` as value, in text order. */
const matches = (text, regex, pick) =>
  [...text.matchAll(regex)].map((m) => ({ index: m.index, value: pick(m) }));

const byIndex = (refs) =>
  refs.sort((a, b) => a.index - b.index).map((ref) => ref.value);

/** The value of attribute `name` in the opening tag `tag`, or undefined. */
function attribute(tag, name) {
  const regex = new RegExp(
    `\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    "i",
  );
  const m = tag.match(regex);
  return m ? (m[1] ?? m[2] ?? m[3]) : undefined;
}

/** Returns the references in a CSS text that load from another origin. */
export function externalReferencesInCss(css) {
  const urls = matches(css, /url\(\s*["']?([^"')\s]+)/gi, (m) => m[1]);
  const imports = matches(css, /@import\s+["']([^"']+)["']/gi, (m) => m[1]);
  return byIndex([...urls, ...imports]).filter(isOutside);
}

/** Returns the references in an HTML text that load from another origin. */
export function externalReferencesInHtml(html) {
  const tags = matches(html, /<(script|link)\b[^>]*>/gi, (m) => [
    attribute(m[0], m[1].toLowerCase() === "script" ? "src" : "href"),
  ]);
  const styles = matches(html, /<style\b[^>]*>([\s\S]*?)<\/style>/gi, (m) =>
    externalReferencesInCss(m[1]),
  );
  const inline = matches(html, /\sstyle\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (m) =>
    externalReferencesInCss(m[1] ?? m[2]),
  );
  return byIndex([...tags, ...styles, ...inline])
    .flat()
    .filter((url) => url !== undefined && isOutside(url));
}

const CHECKS = { ".html": externalReferencesInHtml, ".css": externalReferencesInCss };

/** Returns `{ file, reference }` for every outside reference under `dir`. */
export function checkSite(dir) {
  return readdirSync(dir, { recursive: true })
    .map((path) => String(path).split(sep).join("/"))
    .filter((file) => CHECKS[extname(file)])
    .sort()
    .flatMap((file) =>
      CHECKS[extname(file)](readFileSync(join(dir, file), "utf8")).map(
        (reference) => ({ file, reference }),
      ),
    );
}
