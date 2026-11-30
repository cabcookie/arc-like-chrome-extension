#!/usr/bin/env node
// The alpha release notes (ARC-8): made from the change fragments under
// changes/ that were added since the last alpha (all of them before the
// first), grouped by type (changes/README.md). Markdown for the GitHub
// release; notesHtml turns it into the website's HTML. The command prints the
// Markdown notes of the next alpha.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { isFragment, TYPES } from "../changes.mjs";
import { git } from "../git-base.mjs";
import { alphaHistory } from "./plan.mjs";

const FRONT_MATTER = /^---\n((?:.*\n)*?)---\n/;
const EMPTY = "No changes for users in this alpha.";

const ticket = (path) => Number(path.match(/-(\d+)-/)?.[1] ?? 0);
const title = (type) => type[0].toUpperCase() + type.slice(1);

/** The Markdown notes of `fragments`, each `{ path, text }`. */
export const releaseNotes = (fragments) => {
  const entries = fragments
    .map(({ path, text }) => {
      const front = text.match(FRONT_MATTER);
      return {
        path,
        type: front?.[1].match(/^type:\s*(\S+)\s*$/m)?.[1],
        text: text.slice(front?.[0].length ?? 0).trim().split(/\s*\n\s*/).join(" "),
      };
    })
    .sort((a, b) => ticket(a.path) - ticket(b.path));
  const sections = TYPES.map((type) => [type, entries.filter((entry) => entry.type === type)])
    .filter(([, list]) => list.length > 0)
    .map(([type, list]) => `### ${title(type)}\n\n${list.map((entry) => `- ${entry.text}`).join("\n")}\n`);
  return sections.length > 0 ? sections.join("\n") : `${EMPTY}\n`;
};

const escape = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const inline = (text) =>
  escape(text).replace(/`([^`]+)`/g, (_, code) => `<code>${code}</code>`);

/**
 * The HTML of Markdown notes as releaseNotes writes them: headings (at
 * `level`), lists and paragraphs.
 */
export const notesHtml = (markdown, level = 3) => {
  const html = [];
  let list = false;
  const close = () => {
    if (list) html.push("</ul>");
    list = false;
  };
  for (const line of markdown.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const heading = line.match(/^#{1,6}\s+(.*)$/);
    const item = line.match(/^[-*]\s+(.*)$/);
    if (item) {
      if (!list) html.push("<ul>");
      list = true;
      html.push(`<li>${inline(item[1])}</li>`);
      continue;
    }
    close();
    html.push(heading ? `<h${level}>${inline(heading[1])}</h${level}>` : `<p>${inline(line)}</p>`);
  }
  close();
  return html.join("\n");
};

const main = () => {
  const { last } = alphaHistory();
  const lines = (output) => output.split("\n").filter(Boolean);
  const paths = last
    ? lines(git(["diff", "--name-only", "--no-renames", "--diff-filter=A", last, "HEAD", "--", "changes/"]))
    : lines(git(["ls-files", "changes/"]));
  const fragments = paths
    .filter(isFragment)
    .map((path) => ({ path, text: readFileSync(path, "utf8") }));
  process.stdout.write(releaseNotes(fragments));
};

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
