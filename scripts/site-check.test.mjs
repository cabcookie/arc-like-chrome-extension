// Tests of scripts/site-check.mjs: the website loads no script, stylesheet
// or font from another origin (ARC-7).
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  checkSite,
  externalReferencesInCss,
  externalReferencesInHtml,
} from "./site-check.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("an outside script src is found", () => {
  for (const src of [
    "https://cdn.example.com/a.js",
    "http://example.com/a.js",
    "//cdn.example.com/a.js",
  ]) {
    const html = `<p>x</p><script defer src="${src}"></script>`;
    assert.deepEqual(externalReferencesInHtml(html), [src]);
  }
});

test("an unquoted or upper-case outside script src is found", () => {
  const html = "<SCRIPT SRC=https://cdn.example.com/a.js></SCRIPT>";
  assert.deepEqual(externalReferencesInHtml(html), ["https://cdn.example.com/a.js"]);
});

test("a script from the site itself is allowed", () => {
  assert.deepEqual(externalReferencesInHtml('<script src="app.js"></script>'), []);
  assert.deepEqual(externalReferencesInHtml('<script src="/js/app.js"></script>'), []);
});

test("an outside stylesheet or font link is found", () => {
  const sheet = "https://fonts.googleapis.com/css2?family=Inter";
  const font = "https://fonts.gstatic.com/inter.woff2";
  const html = [
    `<link rel="stylesheet" href="${sheet}">`,
    `<link href="${font}" rel="preload" as="font">`,
  ].join("\n");
  assert.deepEqual(externalReferencesInHtml(html), [sheet, font]);
});

test("a local stylesheet link and outside page links are allowed", () => {
  const html = [
    '<link rel="stylesheet" href="style.css">',
    '<a href="https://addons.mozilla.org/">listing</a>',
  ].join("\n");
  assert.deepEqual(externalReferencesInHtml(html), []);
});

test("outside CSS in a style element or attribute of a page is found", () => {
  const html = [
    "<style>@import url('https://example.com/a.css');</style>",
    '<p style="background: url(//example.com/track.png)">x</p>',
  ].join("\n");
  assert.deepEqual(externalReferencesInHtml(html), [
    "https://example.com/a.css",
    "//example.com/track.png",
  ]);
});

test("an outside @import or font url in CSS is found", () => {
  const css = [
    '@import "https://example.com/base.css";',
    "@font-face { font-family: X; src: url(\"https://example.com/x.woff2\") format('woff2'); }",
  ].join("\n");
  assert.deepEqual(externalReferencesInCss(css), [
    "https://example.com/base.css",
    "https://example.com/x.woff2",
  ]);
});

test("local urls in CSS are allowed", () => {
  const css = "@import 'base.css'; a { background: url(img/x.png); } b { background: url(data:image/png;base64,AA==); }";
  assert.deepEqual(externalReferencesInCss(css), []);
});

test("checkSite walks every HTML and CSS file under the folder", () => {
  const dir = mkdtempSync(join(tmpdir(), "site-check-"));
  try {
    mkdirSync(join(dir, "docs"));
    writeFileSync(join(dir, "index.html"), '<link rel="stylesheet" href="style.css">');
    writeFileSync(join(dir, "docs/a.html"), '<script src="https://example.com/t.js"></script>');
    writeFileSync(join(dir, "style.css"), "@import url(https://example.com/f.css);");
    writeFileSync(join(dir, "notes.txt"), '<script src="https://example.com/ignored.js">');
    assert.deepEqual(checkSite(dir), [
      { file: "docs/a.html", reference: "https://example.com/t.js" },
      { file: "style.css", reference: "https://example.com/f.css" },
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("the site in site/ loads no script, stylesheet or font from another origin", () => {
  assert.deepEqual(checkSite(join(root, "site")), []);
});
