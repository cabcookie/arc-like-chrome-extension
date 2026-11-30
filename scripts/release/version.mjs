// Release versions (ARC-8, GENESIS.md "Releases and website"). Tags follow
// SemVer with a stage: v0.3.1-alpha.4, v0.3.1-beta.2, v0.3.1. The manifest
// takes only numbers, so an alpha or beta build carries X.Y.Z.N and keeps the
// stage in its version name; a stable build carries X.Y.Z.

const NUMBER = "(?:0|[1-9]\\d*)";
const TAG = new RegExp(
  `^v(${NUMBER}\\.${NUMBER}\\.${NUMBER})(?:-(alpha|beta)\\.([1-9]\\d*))?$`,
);
const PLAIN = new RegExp(`^${NUMBER}\\.${NUMBER}\\.${NUMBER}$`);

/**
 * The release a tag names: its channel, its X.Y.Z, its stage number, the
 * manifest version and the version name; null when the tag is no release.
 */
export const parseTag = (tag) => {
  const match = TAG.exec(tag);
  if (!match) return null;
  const [, base, stage, number] = match;
  if (!stage) {
    return { tag, channel: "stable", base, number: null, version: base, versionName: base };
  }
  return {
    tag,
    channel: stage,
    base,
    number: Number(number),
    version: `${base}.${number}`,
    versionName: `${base}-${stage}.${number}`,
  };
};

/** The tag of the next alpha of `base` (X.Y.Z, from package.json), given the repository's tags. */
export const nextAlphaTag = (base, tags) => {
  if (!PLAIN.test(base)) {
    throw new Error(`the version "${base}" in package.json must be a plain X.Y.Z`);
  }
  const releases = tags.map(parseTag).filter((release) => release?.base === base);
  if (releases.some((release) => release.channel === "stable")) {
    throw new Error(`${base} is released; raise the version in package.json`);
  }
  const last = Math.max(
    0,
    ...releases.filter((release) => release.channel === "alpha").map((release) => release.number),
  );
  return `v${base}-alpha.${last + 1}`;
};
