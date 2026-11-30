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
    // Firefox's update manifest format; no add-on is listed until the
    // channel's first signed build (ARC-8).
    assert.deepEqual(JSON.parse(read(path)), { addons: {} });
  });
}

test("the landing page links to every other page", () => {
  const html = read("site/index.html");
  for (const path of Object.values(PAGES).filter((p) => p !== "index.html")) {
    assert.ok(html.includes(`href="${path}"`), `no link to ${path}`);
  }
});
