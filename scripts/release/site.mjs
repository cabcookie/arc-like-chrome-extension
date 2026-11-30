#!/usr/bin/env node
// The release pages of the website (ARC-8), written at every deploy from the
// repository's GitHub releases, so nothing is committed back to main: the
// alpha update manifest (updates/alpha.json), the newest alpha on the
// install page, its signed file under downloads/, and the alpha release
// notes. The update manifest links each version to its file in the GitHub
// release, which never moves; the website keeps only the newest file.
//
// node scripts/release/site.mjs --releases releases.json --out _site

import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { CHANNELS } from "./channels.mjs";
import { notesHtml } from "./notes.mjs";
import { parseTag } from "./version.mjs";

const escape = (text) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * The published alpha releases with a signed .xpi, newest first, from the
 * GitHub API's releases (a list, or a list of pages).
 */
export const alphaReleases = (releases) =>
  releases
    .flat()
    .filter((release) => !release.draft)
    .map((release) => {
      const parsed = parseTag(release.tag_name);
      const asset = release.assets.find((a) => a.name.endsWith(".xpi"));
      if (parsed?.channel !== "alpha" || !asset) return null;
      return {
        tag: parsed.tag,
        version: parsed.version,
        versionName: parsed.versionName,
        url: release.html_url,
        date: (release.published_at ?? "").slice(0, 10),
        notes: release.body ?? "",
        xpi: {
          name: asset.name,
          url: asset.browser_download_url,
          ...(asset.digest && { hash: asset.digest }),
        },
      };
    })
    .filter(Boolean)
    .sort((a, b) => newer(b.version, a.version));

/** Below zero when version `a` is older than `b`, by their numbers. */
const newer = (a, b) => {
  const [x, y] = [a, b].map((version) => version.split(".").map(Number));
  return x.reduce((order, part, i) => order || part - y[i], 0);
};

/** Firefox's update manifest for the alpha add-on, oldest version first. */
export const updateManifest = (alphas) =>
  alphas.length === 0
    ? { addons: {} }
    : {
        addons: {
          [CHANNELS.alpha.id]: {
            updates: [...alphas].reverse().map((alpha) => ({
              version: alpha.version,
              update_link: alpha.xpi.url,
              ...(alpha.xpi.hash && { update_hash: alpha.xpi.hash }),
            })),
          },
        },
      };

/** The website's path of an alpha's signed file. */
const download = (alpha) => `downloads/${alpha.xpi.name}`;

/** The install page's alpha section: the newest alpha, or none yet. */
export const installSection = (latest) =>
  latest
    ? [
        `<p>The newest alpha is <strong>${escape(latest.versionName)}</strong>, from ${escape(latest.date)}. Firefox keeps it up to date on its own.</p>`,
        `<p><a href="${escape(download(latest))}">Install ${escape(latest.versionName)}</a> · <a href="${escape(latest.url)}">GitHub release</a> · <a href="release-notes.html#${escape(latest.tag)}">Release notes</a></p>`,
      ].join("\n")
    : "<p>No alpha yet.</p>";

/** The release notes page's alpha section: one article per alpha, newest first. */
export const notesSection = (alphas) =>
  alphas.length === 0
    ? "<p>No alpha yet.</p>"
    : alphas
        .map((alpha) =>
          [
            `<article id="${escape(alpha.tag)}">`,
            `<h3>${escape(alpha.versionName)}</h3>`,
            `<p><time datetime="${escape(alpha.date)}">${escape(alpha.date)}</time> · <a href="${escape(alpha.url)}">GitHub release</a></p>`,
            notesHtml(alpha.notes, 4),
            "</article>",
          ].join("\n"),
        )
        .join("\n");

const fill = (path, marker, html) => {
  const text = readFileSync(path, "utf8");
  if (!text.includes(marker)) throw new Error(`${path} has no ${marker}`);
  writeFileSync(path, text.replace(marker, html));
};

/**
 * Copies `site` to `out` and writes the alpha release pages from `releases`;
 * `download(url)` returns the bytes of the newest alpha's signed file.
 */
export const writeSite = async ({ site, out, releases, download: fetchFile }) => {
  cpSync(site, out, { recursive: true });
  const alphas = alphaReleases(releases);
  writeFileSync(join(out, "updates/alpha.json"), `${JSON.stringify(updateManifest(alphas), null, 2)}\n`);
  fill(join(out, "install.html"), "<!-- alpha:install -->", installSection(alphas[0]));
  fill(join(out, "release-notes.html"), "<!-- alpha:notes -->", notesSection(alphas));
  if (alphas[0]) {
    mkdirSync(join(out, "downloads"), { recursive: true });
    writeFileSync(join(out, download(alphas[0])), await fetchFile(alphas[0].xpi.url));
  }
};

const main = async () => {
  const { values } = parseArgs({
    options: { releases: { type: "string" }, out: { type: "string" }, site: { type: "string", default: "site" } },
  });
  if (!values.releases || !values.out) {
    console.error("usage: site.mjs --releases <releases.json> --out <dir> [--site site]");
    process.exit(1);
  }
  await writeSite({
    site: values.site,
    out: values.out,
    releases: JSON.parse(readFileSync(values.releases, "utf8")),
    download: async (url) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
      return Buffer.from(await response.arrayBuffer());
    },
  });
  console.log(`site: wrote the alpha release pages into ${values.out}`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
