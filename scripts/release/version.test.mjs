// Tests of the release versions (ARC-8): a tag names the channel, the
// manifest version and the version name a build carries, and the next alpha
// follows the last one for the same X.Y.Z.
import assert from "node:assert/strict";
import { test } from "node:test";

import { nextAlphaTag, parseTag } from "./version.mjs";

test("an alpha tag gives the manifest version X.Y.Z.N and keeps the stage in the version name", () => {
  assert.deepEqual(parseTag("v0.3.1-alpha.4"), {
    tag: "v0.3.1-alpha.4",
    channel: "alpha",
    base: "0.3.1",
    number: 4,
    version: "0.3.1.4",
    versionName: "0.3.1-alpha.4",
  });
});

test("a beta tag gives X.Y.Z.N, and a stable tag the plain X.Y.Z", () => {
  assert.equal(parseTag("v0.3.1-beta.2").channel, "beta");
  assert.equal(parseTag("v0.3.1-beta.2").version, "0.3.1.2");
  assert.deepEqual(parseTag("v0.3.1"), {
    tag: "v0.3.1",
    channel: "stable",
    base: "0.3.1",
    number: null,
    version: "0.3.1",
    versionName: "0.3.1",
  });
});

test("a tag that is no release returns null", () => {
  for (const tag of ["0.3.1", "v0.3", "v0.3.1-rc.1", "v0.3.1-alpha", "v01.2.3", "v0.3.1-alpha.0", "v0.3.1-alpha.04"]) {
    assert.equal(parseTag(tag), null, tag);
  }
});

test("the first alpha of a version is alpha.1", () => {
  assert.equal(nextAlphaTag("0.1.0", []), "v0.1.0-alpha.1");
  assert.equal(nextAlphaTag("0.1.0", ["v0.0.9-alpha.7", "unrelated"]), "v0.1.0-alpha.1");
});

test("the next alpha counts on from the highest alpha of the same version, by number", () => {
  const tags = ["v0.1.0-alpha.1", "v0.1.0-alpha.10", "v0.1.0-alpha.9", "v0.1.0-beta.3", "v0.2.0-alpha.20"];
  assert.equal(nextAlphaTag("0.1.0", tags), "v0.1.0-alpha.11");
});

test("no alpha follows a version that is already released as stable", () => {
  assert.throws(() => nextAlphaTag("0.1.0", ["v0.1.0-alpha.3", "v0.1.0"]), /0\.1\.0 is released; raise the version in package\.json/);
});

test("the base version must be a plain X.Y.Z", () => {
  assert.throws(() => nextAlphaTag("0.1", []), /X\.Y\.Z/);
  assert.throws(() => nextAlphaTag("0.1.0-alpha.1", []), /X\.Y\.Z/);
});
