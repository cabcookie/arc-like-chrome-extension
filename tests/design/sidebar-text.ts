// Reads the words a user would see in the sidebar mock-up (docs/design/sidebar.html).
//
// The mock-up mixes three kinds of text:
// - the sidebar's own words, which the owner approves in docs/design/sidebar.md;
// - sample data (page titles, folder and Space names, addresses), marked with
//   `data-sample` on its element, or as `<var data-name="…">` inside a sentence,
//   which reads as `{…}`, the placeholder the wording table uses;
// - notes for the reader of the mock-up, marked with `data-annotation`, and the
//   page's own `<title>`, `<style>` and inline SVG.
// Only the first kind is returned.

const SKIPPED_TAGS = new Set(["style", "title", "svg", "script", "head"]);
const VOID_TAGS = new Set(["br", "hr", "img", "input", "meta", "link", "path", "circle", "rect"]);
/** Inline tags that stay inside one sentence instead of splitting it. */
const INLINE = /<\/?(?:kbd|b|strong|em|q)\b[^>]*>/g;
/** Attributes whose value the user sees. */
const VISIBLE_ATTRIBUTES = ["placeholder", "title", "aria-label", "value"];

const decode = (text: string): string =>
  text
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");

const tidy = (text: string): string => decode(text).replace(/\s+/g, " ").trim();

const attribute = (tag: string, name: string): string | undefined => {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)')`));
  return match ? (match[2] ?? match[3]) : undefined;
};

const hasAttribute = (tag: string, name: string): boolean =>
  new RegExp(`\\s${name}(?:[\\s=>/]|$)`).test(tag);

/** Every distinct string a user sees in the mock-up, in document order. */
export const visibleWords = (html: string): string[] => {
  const source = html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<var\b[^>]*data-name="([^"]+)"[^>]*>[\s\S]*?<\/var>/g, "{$1}")
    .replace(INLINE, "");
  const words: string[] = [];
  const add = (text: string | undefined) => {
    const word = text === undefined ? "" : tidy(text);
    if (word !== "" && !words.includes(word)) words.push(word);
  };
  const stack: { name: string; hidden: boolean }[] = [];
  const inHidden = () => stack.some((entry) => entry.hidden);

  for (const part of source.split(/(<[^>]+>)/)) {
    if (!part.startsWith("<")) {
      if (!inHidden()) add(part);
      continue;
    }
    if (part.startsWith("<!")) continue;
    const closing = part.match(/^<\/\s*([a-zA-Z0-9-]+)/);
    if (closing) {
      const name = (closing[1] ?? "").toLowerCase();
      const index = stack.map((entry) => entry.name).lastIndexOf(name);
      if (index >= 0) stack.length = index;
      continue;
    }
    const name = (part.match(/^<\s*([a-zA-Z0-9-]+)/)?.[1] ?? "").toLowerCase();
    const hidden =
      SKIPPED_TAGS.has(name) || hasAttribute(part, "data-sample") || hasAttribute(part, "data-annotation");
    if (!inHidden() && !hidden) {
      // An option's value is what the page reads, not what the user sees.
      for (const attr of VISIBLE_ATTRIBUTES) if (!(name === "option" && attr === "value")) add(attribute(part, attr));
    }
    if (!VOID_TAGS.has(name) && !part.endsWith("/>")) stack.push({ name, hidden });
  }
  return words;
};

/** The words and places in the table under "## Every word" in docs/design/sidebar.md. */
export const tableWords = (markdown: string): { word: string; where: string }[] =>
  (markdown.split(/^## Every word$/m)[1] ?? "")
    .split(/^## /m)[0]!
    .split("\n")
    .filter((line) => line.startsWith("|") && !/^\|\s*-/.test(line))
    .slice(1)
    .map((line) => line.split("|").slice(1, -1).map((cell) => cell.trim()))
    .map(([word = "", where = ""]) => ({ word: word.replace(/^`|`$/g, ""), where }));
