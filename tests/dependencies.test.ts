import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const pkg = JSON.parse(readFileSync("package.json", "utf8")) as {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
};
const lockfile = readFileSync("pnpm-lock.yaml", "utf8");

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

describe("dependencies", () => {
  const all = { ...pkg.dependencies, ...pkg.devDependencies };

  for (const [name, version] of Object.entries(all)) {
    it(`${name} is pinned to an exact version in pnpm-lock.yaml`, () => {
      expect(version).toMatch(/^\d+\.\d+\.\d+$/);
      // The importer entry: '<name>': / specifier: <version> / version: <version>(peers)
      const entry = new RegExp(
        `'?${escape(name)}'?:\\n\\s+specifier: ${escape(version)}\\n\\s+version: ${escape(version)}\\b`,
      );
      expect(lockfile).toMatch(entry);
    });
  }
});
