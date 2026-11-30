// The repository's licence (ARC-18): Apache License 2.0, chosen by the owner
// in ARC-12. LICENSE holds the official text unchanged, NOTICE names the
// project and the copyright holder, and package.json declares the same licence.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** SHA-256 of https://www.apache.org/licenses/LICENSE-2.0.txt as published. */
const APACHE_2_0_SHA256 =
  "cfc7749b96f63bd31c3c42b5c471bf756814053e847c10f3eb003417bc523d30";

/** The heading each SPDX id's licence text opens with, in its first lines. */
const HEADINGS: Record<string, RegExp> = {
  "Apache-2.0": /^\s*Apache License\s*\n\s*Version 2\.0, January 2004\s*$/m,
};

const read = (path: string) => readFileSync(path, "utf8");

/** The first non-empty lines of a licence text, joined, where its heading is. */
const firstLines = (text: string, count = 2) =>
  text
    .split("\n")
    .filter((line) => line.trim() !== "")
    .slice(0, count)
    .join("\n");

describe("licence", () => {
  it("LICENSE holds the full Apache License 2.0 text, unchanged", () => {
    expect(existsSync("LICENSE"), "LICENSE is missing").toBe(true);
    const sha = createHash("sha256").update(readFileSync("LICENSE")).digest("hex");
    expect(sha).toBe(APACHE_2_0_SHA256);
  });

  it("NOTICE names the project and its copyright holder, with the year", () => {
    expect(existsSync("NOTICE"), "NOTICE is missing").toBe(true);
    const notice = read("NOTICE");
    expect(notice).toMatch(/^Browse-like-with-Arc$/m);
    expect(notice).toMatch(/^Copyright 2026 Carsten Koch$/m);
  });

  it('package.json declares "license": "Apache-2.0"', () => {
    expect(JSON.parse(read("package.json")).license).toBe("Apache-2.0");
  });

  it("package.json's license field and the first lines of LICENSE agree", () => {
    const license = JSON.parse(read("package.json")).license as string;
    const heading = HEADINGS[license];
    expect(heading, `no known licence heading for "${license}"`).toBeDefined();
    expect(firstLines(read("LICENSE"))).toMatch(heading as RegExp);
  });
});
