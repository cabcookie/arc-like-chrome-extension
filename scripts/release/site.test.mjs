// Tests of the release pages of the website (ARC-8): the alpha update
// manifest, the install link and the release notes, written into the site at
// every deploy from the repository's GitHub releases.
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { CHANNELS } from "./channels.mjs";
import { alphaReleases, installSection, notesSection, updateManifest, writeSite } from "./site.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const REPO = "https://github.com/cabcookie/browse-like-with-arc";

/** A GitHub release of `tag` as the REST API returns it. */
const release = (tag, { body = "### Added\n\n- Something.\n", draft = false, xpi = true, digest = "sha256:ab12" } = {}) => ({
  tag_name: tag,
  html_url: `${REPO}/releases/tag/${tag}`,
  body,
  draft,
  published_at: "2026-11-30T12:00:00Z",
  assets: xpi
    ? [
        { name: "notes.txt", browser_download_url: `${REPO}/releases/download/${tag}/notes.txt` },
        {
          name: `browse-like-with-arc-${tag.slice(1)}.xpi`,
          browser_download_url: `${REPO}/releases/download/${tag}/browse-like-with-arc-${tag.slice(1)}.xpi`,
          digest,
        },
      ]
    : [],
});

test("the alpha releases are the published alpha tags with a signed file, newest first", () => {
  const alphas = alphaReleases([
    release("v0.1.0-alpha.1"),
    release("v0.1.0-alpha.10"),
    release("v0.1.0-alpha.2", { draft: true }),
    release("v0.1.0-alpha.3", { xpi: false }),
    release("v0.1.0-beta.1"),
    release("v0.1.0-alpha.9"),
  ]);
  assert.deepEqual(
    alphas.map((alpha) => alpha.tag),
    ["v0.1.0-alpha.10", "v0.1.0-alpha.9", "v0.1.0-alpha.1"],
  );
  assert.deepEqual(alphas[0], {
    tag: "v0.1.0-alpha.10",
    version: "0.1.0.10",
    versionName: "0.1.0-alpha.10",
    url: `${REPO}/releases/tag/v0.1.0-alpha.10`,
    date: "2026-11-30",
    notes: "### Added\n\n- Something.\n",
    xpi: {
      name: "browse-like-with-arc-0.1.0-alpha.10.xpi",
      url: `${REPO}/releases/download/v0.1.0-alpha.10/browse-like-with-arc-0.1.0-alpha.10.xpi`,
      hash: "sha256:ab12",
    },
  });
});

test("the update manifest lists every alpha under the alpha add-on id, with its signed file and hash", () => {
  const alphas = alphaReleases([release("v0.1.0-alpha.1"), release("v0.1.0-alpha.2", { digest: undefined })]);
  assert.deepEqual(updateManifest(alphas), {
    addons: {
      [CHANNELS.alpha.id]: {
        updates: [
          {
            version: "0.1.0.1",
            update_link: `${REPO}/releases/download/v0.1.0-alpha.1/browse-like-with-arc-0.1.0-alpha.1.xpi`,
            update_hash: "sha256:ab12",
          },
          {
            version: "0.1.0.2",
            update_link: `${REPO}/releases/download/v0.1.0-alpha.2/browse-like-with-arc-0.1.0-alpha.2.xpi`,
          },
        ],
      },
    },
  });
  assert.deepEqual(updateManifest([]), { addons: {} });
});

test("the install section links to the newest alpha on the website, its release and its notes", () => {
  const [latest] = alphaReleases([release("v0.1.0-alpha.4")]);
  const html = installSection(latest);
  assert.ok(html.includes('href="downloads/browse-like-with-arc-0.1.0-alpha.4.xpi"'), html);
  assert.ok(html.includes(`href="${REPO}/releases/tag/v0.1.0-alpha.4"`), html);
  assert.ok(html.includes('href="release-notes.html#v0.1.0-alpha.4"'), html);
  assert.match(html, /0\.1\.0-alpha\.4/);
  assert.match(installSection(undefined), /No alpha yet/);
});

test("the notes section has one entry per alpha, newest first, with its notes as HTML", () => {
  const html = notesSection(alphaReleases([release("v0.1.0-alpha.1"), release("v0.1.0-alpha.2", { body: "- <b>bold</b>" })]));
  const second = html.indexOf('<article id="v0.1.0-alpha.2">');
  const first = html.indexOf('<article id="v0.1.0-alpha.1">');
  assert.ok(second >= 0 && first > second, html);
  assert.ok(html.includes("<li>&lt;b&gt;bold&lt;/b&gt;</li>"), html);
  assert.ok(html.includes("<h4>Added</h4>"), html);
  assert.match(notesSection([]), /No alpha yet/);
});

test("writeSite fills the site's alpha places, writes the update manifest and puts the newest alpha on the website", async () => {
  const out = mkdtempSync(join(tmpdir(), "arc-site-"));
  const fetched = [];
  try {
    await writeSite({
      site: join(ROOT, "site"),
      out,
      releases: [[release("v0.1.0-alpha.1")], [release("v0.1.0-alpha.2")]],
      download: async (url) => {
        fetched.push(url);
        return Buffer.from("signed");
      },
    });
    const read = (path) => readFileSync(join(out, path), "utf8");
    assert.deepEqual(
      Object.keys(JSON.parse(read("updates/alpha.json")).addons[CHANNELS.alpha.id].updates),
      ["0", "1"],
    );
    assert.deepEqual(JSON.parse(read("updates/beta.json")), { addons: {} });
    assert.ok(read("install.html").includes('href="downloads/browse-like-with-arc-0.1.0-alpha.2.xpi"'));
    assert.ok(!read("install.html").includes("<!-- alpha:"));
    assert.ok(read("release-notes.html").includes('<article id="v0.1.0-alpha.1">'));
    assert.ok(!read("release-notes.html").includes("<!-- alpha:"));
    assert.equal(read("downloads/browse-like-with-arc-0.1.0-alpha.2.xpi"), "signed");
    assert.deepEqual(fetched, [`${REPO}/releases/download/v0.1.0-alpha.2/browse-like-with-arc-0.1.0-alpha.2.xpi`]);
    assert.ok(existsSync(join(out, "docs/install.html")));
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});

test("writeSite without alphas leaves the update manifest empty and says there is no alpha yet", async () => {
  const out = mkdtempSync(join(tmpdir(), "arc-site-"));
  try {
    cpSync(join(ROOT, "site"), out, { recursive: true });
    await writeSite({ site: join(ROOT, "site"), out, releases: [], download: async () => assert.fail("no download") });
    assert.deepEqual(JSON.parse(readFileSync(join(out, "updates/alpha.json"), "utf8")), { addons: {} });
    assert.match(readFileSync(join(out, "install.html"), "utf8"), /No alpha yet/);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
});
