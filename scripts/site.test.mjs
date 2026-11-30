// Tests of the website in site/ (ARC-7): the pages it must hold, the stable
// paths of the update manifests, and the workflow that publishes it to
// GitHub Pages. The check for outside origins lives in site-check.test.mjs.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const site = join(root, "site");
const read = (path) => readFileSync(join(root, path), "utf8");

const PAGES = {
  "landing page": "index.html",
  "install page": "install.html",
  "release notes page": "release-notes.html",
  "documentation: install": "docs/install.html",
  "documentation: guided setup": "docs/guided-setup.html",
  "documentation: shortcuts": "docs/shortcuts.html",
  "documentation: Spaces": "docs/spaces.html",
};

for (const [name, path] of Object.entries(PAGES)) {
  test(`site has the ${name} at ${path}`, () => {
    assert.ok(existsSync(join(site, path)), `site/${path} is missing`);
    assert.match(read(`site/${path}`), /^<!doctype html>/i);
  });
}

test("the install page has one place per channel", () => {
  const html = read("site/install.html");
  for (const channel of ["alpha", "beta", "stable"]) {
    assert.match(html, new RegExp(`<section id="${channel}">`), channel);
  }
});

for (const channel of ["alpha", "beta"]) {
  test(`site serves the ${channel} update manifest at updates/${channel}.json`, () => {
    const path = `site/updates/${channel}.json`;
    assert.ok(existsSync(join(root, path)), `${path} is missing`);
    // Firefox's update manifest format, empty in site/: the Pages workflow
    // lists the channel's signed builds in it at every deploy (ARC-8).
    assert.deepEqual(JSON.parse(read(path)), { addons: {} });
  });
}

const WORKFLOW = ".github/workflows/pages.yml";

test("a workflow publishes site/ to GitHub Pages on every push to main that touches it", () => {
  assert.ok(existsSync(join(root, WORKFLOW)), `${WORKFLOW} is missing`);
  const yml = read(WORKFLOW);
  assert.match(yml, /^on:\n {2}push:\n {4}branches: \[main\]\n {4}paths:\n/m);
  assert.match(yml, /^ {6}- "site\/\*\*"$/m);
  assert.match(yml, /^ {2}pages: write$/m);
  assert.match(yml, /^ {2}id-token: write$/m);
  // site/ plus the release pages, written into _site/ (ARC-8).
  assert.match(yml, /run: node scripts\/release\/site\.mjs --releases releases\.json --out _site$/m);
  assert.match(yml, /uses: actions\/upload-pages-artifact@.*\n\s+with:\n\s+path: _site\n/);
  assert.match(yml, /uses: actions\/deploy-pages@/);
});

test("the Pages workflow checks the site before it publishes it", () => {
  const yml = read(WORKFLOW);
  const check = yml.indexOf("run: node --test scripts/site.test.mjs scripts/site-check.test.mjs");
  assert.ok(check > 0, "no site check step");
  assert.ok(check < yml.indexOf("actions/upload-pages-artifact"), "check runs after upload");
});

test("the Pages workflow pins every action to an exact version", () => {
  const uses = [...read(WORKFLOW).matchAll(/uses: (\S+)/g)].map((m) => m[1]);
  assert.ok(uses.length > 0);
  for (const action of uses) {
    assert.match(action, /@(v\d+\.\d+\.\d+|[0-9a-f]{40})$/, action);
  }
});

test("the landing page links to every other page", () => {
  const html = read("site/index.html");
  for (const path of Object.values(PAGES).filter((p) => p !== "index.html")) {
    assert.ok(html.includes(`href="${path}"`), `no link to ${path}`);
  }
});

test("the landing page footer names the licence and links to LICENSE in the repository", () => {
  const html = read("site/index.html");
  const footer = html.match(/<footer>([\s\S]*?)<\/footer>/);
  assert.ok(footer, "the landing page has no footer");
  assert.match(footer[1], /Licensed under the Apache License 2\.0/);
  assert.ok(
    footer[1].includes(
      'href="https://github.com/cabcookie/browse-like-with-arc/blob/main/LICENSE"',
    ),
    "the footer does not link to LICENSE",
  );
});

/**
 * The text of a page's main section, without the documentation menu and the
 * heading every documentation page starts with.
 */
const mainText = (html) =>
  (html.match(/<main>([\s\S]*)<\/main>/)?.[1] ?? "")
    .replace(/<ul class="docs">[\s\S]*?<\/ul>/, "")
    .replace(/<h1>[\s\S]*?<\/h1>/, "")
    .replace(/<[^>]*>/g, "")
    .trim();

// Documentation pages that still have only their heading, each with the
// ticket that writes it. Every other documentation page must say something.
const DOCS_TO_WRITE = {
  "docs/guided-setup.html": "ARC-41",
  "docs/install.html": "no ticket yet",
};

const writtenDocs = Object.values(PAGES).filter(
  (path) => path.startsWith("docs/") && !(path in DOCS_TO_WRITE),
);

for (const path of writtenDocs) {
  test(`the documentation page ${path} has a non-empty main section`, () => {
    assert.notEqual(mainText(read(`site/${path}`)), "", `site/${path} has only its heading`);
  });
}
