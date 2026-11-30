#!/usr/bin/env node
// The release pages of the website (ARC-8, ARC-57, ARC-66), written at every
// deploy from the repository's GitHub releases, so nothing is committed back
// to main. For alpha and beta alike: the newest release on the install page,
// its file under downloads/, and the channel's release notes. The beta also
// gets its update manifest (updates/beta.json, under the beta's add-on id),
// which links each version to its signed file in the GitHub release, which
// never moves. The alpha is unsigned, so it gets none: release Firefox does
// not install it, and it does not update on its own. The website keeps only
// the newest file of each channel.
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

/** The channels whose releases the website lists. */
const CHANNELS_ON_SITE = ["alpha", "beta"];

/** The channels that update from an update manifest on the website. */
const CHANNELS_WITH_UPDATES = ["beta"];

/**
 * The published releases of `channel` (alpha or beta) with an .xpi,
 * newest first, from the GitHub API's releases (a list, or a list of pages).
 */
export const channelReleases = (releases, channel) =>
  releases
    .flat()
    .filter((release) => !release.draft)
    .map((release) => {
      const parsed = parseTag(release.tag_name);
      const asset = release.assets.find((a) => a.name.endsWith(".xpi"));
      if (parsed?.channel !== channel || !asset) return null;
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

/** The published alpha releases, newest first. */
export const alphaReleases = (releases) => channelReleases(releases, "alpha");

/** Below zero when version `a` is older than `b`, by their numbers. */
const newer = (a, b) => {
  const [x, y] = [a, b].map((version) => version.split(".").map(Number));
  return x.reduce((order, part, i) => order || part - y[i], 0);
};

/**
 * Firefox's update manifest for the add-on of `channel`, oldest version
 * first; `list` holds only that channel's releases.
 */
export const updateManifest = (list, channel) =>
  list.length === 0
    ? { addons: {} }
    : {
        addons: {
          [CHANNELS[channel].id]: {
            updates: [...list].reverse().map((release) => ({
              version: release.version,
              update_link: release.xpi.url,
              ...(release.xpi.hash && { update_hash: release.xpi.hash }),
            })),
          },
        },
      };

/** The website's path of a release's file. */
const download = (release) => `downloads/${release.xpi.name}`;

const none = (channel) => `<p>No ${channel} yet.</p>`;

/** How a channel's build stays current: the beta updates itself, the unsigned alpha does not. */
const UPDATES = {
  alpha: "It is unsigned and does not update on its own.",
  beta: "Firefox keeps it up to date on its own.",
};

/** The install page's section of `channel`: its newest release, or none yet. */
export const installSection = (latest, channel = "alpha") =>
  latest
    ? [
        `<p>The newest ${channel} is <strong>${escape(latest.versionName)}</strong>, from ${escape(latest.date)}. ${UPDATES[channel]}</p>`,
        `<p><a href="${escape(download(latest))}">Install ${escape(latest.versionName)}</a> · <a href="${escape(latest.url)}">GitHub release</a> · <a href="release-notes.html#${escape(latest.tag)}">Release notes</a></p>`,
      ].join("\n")
    : none(channel);

/** The release notes page's section of `channel`: one article per release, newest first. */
export const notesSection = (list, channel = "alpha") =>
  list.length === 0
    ? none(channel)
    : list
        .map((release) =>
          [
            `<article id="${escape(release.tag)}">`,
            `<h3>${escape(release.versionName)}</h3>`,
            `<p><time datetime="${escape(release.date)}">${escape(release.date)}</time> · <a href="${escape(release.url)}">GitHub release</a></p>`,
            notesHtml(release.notes, 4),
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
 * Copies `site` to `out` and writes the release pages of alpha and beta from
 * `releases`; `download(url)` returns the bytes of a release's file, called
 * for the newest release of each channel.
 */
export const writeSite = async ({ site, out, releases, download: fetchFile }) => {
  cpSync(site, out, { recursive: true });
  for (const channel of CHANNELS_ON_SITE) {
    const list = channelReleases(releases, channel);
    if (CHANNELS_WITH_UPDATES.includes(channel)) {
      const manifest = updateManifest(list, channel);
      writeFileSync(join(out, `updates/${channel}.json`), `${JSON.stringify(manifest, null, 2)}\n`);
    }
    fill(join(out, "install.html"), `<!-- ${channel}:install -->`, installSection(list[0], channel));
    fill(join(out, "release-notes.html"), `<!-- ${channel}:notes -->`, notesSection(list, channel));
    if (list[0]) {
      mkdirSync(join(out, "downloads"), { recursive: true });
      writeFileSync(join(out, download(list[0])), await fetchFile(list[0].xpi.url));
    }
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
  console.log(`site: wrote the alpha and beta release pages and the beta update manifest into ${values.out}`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
