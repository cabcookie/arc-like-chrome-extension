// Tests of the beta plan (ARC-57): a pushed tag vX.Y.Z-beta.N becomes a beta
// only when it sits on release/X.Y, matches package.json, numbers on from the
// last beta, and the release branch holds its curated notes.
import assert from "node:assert/strict";
import { test } from "node:test";

import { notesPath, planBeta, planDryRun } from "./beta.mjs";

const valid = {
  tag: "v0.2.0-beta.2",
  base: "0.2.0",
  tags: ["v0.2.0-beta.1", "v0.2.0-alpha.7", "v0.1.0-beta.4", "v0.1.0"],
  branches: ["origin/release/0.2"],
  notes: "### Added\n\n- Spaces.\n",
};

test("a beta tag on its release branch, with notes, names the build and the notes file", () => {
  assert.deepEqual(planBeta(valid), {
    tag: "v0.2.0-beta.2",
    version: "0.2.0.2",
    versionName: "0.2.0-beta.2",
    notes: "release-notes/0.2.md",
  });
  assert.equal(planBeta({ ...valid, branches: ["main", "release/0.2"] }).tag, "v0.2.0-beta.2");
});

test("the curated notes of X.Y.Z live in release-notes/X.Y.md", () => {
  assert.equal(notesPath("0.2.0"), "release-notes/0.2.md");
  assert.equal(notesPath("1.12.3"), "release-notes/1.12.md");
});

test("only a beta tag makes a beta", () => {
  for (const tag of ["v0.2.0-alpha.3", "v0.2.0", "release/0.2", "v0.2.0-beta"]) {
    assert.throws(() => planBeta({ ...valid, tag }), /is no beta tag such as v0\.2\.0-beta\.1/, tag);
  }
});

test("a beta tag must sit on the release branch of its X.Y", () => {
  for (const branches of [[], ["origin/main"], ["origin/release/0.1"], ["origin/release/0.20"]]) {
    assert.throws(() => planBeta({ ...valid, branches }), /v0\.2\.0-beta\.2 must be on the branch release\/0\.2/);
  }
});

test("a beta tag must name the X.Y.Z in package.json on the tagged commit", () => {
  assert.throws(
    () => planBeta({ ...valid, base: "0.2.1" }),
    /v0\.2\.0-beta\.2 is for 0\.2\.0, but package\.json on the tagged commit says 0\.2\.1/,
  );
});

test("a beta tag numbers on from the last beta of its X.Y.Z, without gaps", () => {
  assert.throws(() => planBeta({ ...valid, tag: "v0.2.0-beta.3" }), /the next beta of 0\.2\.0 is v0\.2\.0-beta\.2/);
  // The pushed tag itself is among the repository's tags, and does not count.
  assert.equal(planBeta({ ...valid, tag: "v0.2.0-beta.1", tags: ["v0.2.0-beta.1"] }).tag, "v0.2.0-beta.1");
  assert.equal(planBeta({ ...valid, tags: [...valid.tags, "v0.2.0-beta.2"] }).tag, "v0.2.0-beta.2");
  assert.throws(
    () => planBeta({ ...valid, tags: [...valid.tags, "v0.2.0-beta.2", "v0.2.0-beta.3"] }),
    /the next beta of 0\.2\.0 is v0\.2\.0-beta\.4/,
  );
});

test("no beta follows an X.Y.Z that is already released as stable", () => {
  assert.throws(
    () => planBeta({ ...valid, tags: [...valid.tags, "v0.2.0"] }),
    /0\.2\.0 is released; raise the version in package\.json on release\/0\.2/,
  );
});

test("without its curated notes the beta stops and says which file to write", () => {
  for (const notes of [null, "", "  \n"]) {
    assert.throws(
      () => planBeta({ ...valid, notes }),
      /release-notes\/0\.2\.md is missing or empty on release\/0\.2: write the curated beta notes there \(docs\/releases\.md\)/,
    );
  }
});

test("the dry run plans the next beta of package.json's X.Y.Z without branch or notes", () => {
  assert.deepEqual(planDryRun({ base: "0.2.0", tags: ["v0.2.0-beta.1"] }), {
    tag: "v0.2.0-beta.2",
    version: "0.2.0.2",
    versionName: "0.2.0-beta.2",
    notes: "release-notes/0.2.md",
  });
  assert.equal(planDryRun({ base: "0.3.0", tags: [] }).tag, "v0.3.0-beta.1");
});
