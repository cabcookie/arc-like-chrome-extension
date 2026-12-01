import { readFileSync } from "node:fs";

// Reads the parts of the design proposal (docs/design/sidebar.html and
// sidebar.md) that the tests of each proposal part look at.

export const readMockup = (): string => readFileSync("docs/design/sidebar.html", "utf8");
export const readProposal = (): string => readFileSync("docs/design/sidebar.md", "utf8");

/** The numbered item `n` under "## Choices this proposal makes" in sidebar.md. */
export const choice = (n: number): string =>
  (readProposal().split(/^## Choices this proposal makes$/m)[1] ?? "")
    .split(/^(?=\d+\. )/m)
    .find((item) => item.startsWith(`${n}. `)) ?? "";

/** The HTML of the element that carries `data-state="<state>"`, up to its closing tag. */
export const frame = (html: string, state: string): string => {
  const start = html.search(new RegExp(`<([a-z]+)[^>]*data-state="${state}"`));
  if (start < 0) return "";
  const name = html.slice(start + 1).match(/^[a-z]+/)?.[0] ?? "";
  const tags = new RegExp(`<${name}\\b|</${name}>`, "g");
  tags.lastIndex = start;
  let depth = 0;
  for (let match = tags.exec(html); match; match = tags.exec(html)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) return html.slice(start, match.index + match[0].length);
  }
  return html.slice(start);
};

/** The rows of the "## The frames" table of sidebar.md, as [number, frame]. */
export const frameRows = (): [number, string][] =>
  [
    ...(readProposal().split(/^## The frames$/m)[1] ?? "")
      .split(/^## /m)[0]!
      .matchAll(/^\| (\d+) \| ([^|]+) \|/gm),
  ].map((match) => [Number(match[1]), match[2]!.trim()]);
