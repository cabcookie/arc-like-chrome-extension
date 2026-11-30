import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The Alpha workflow and the website's release pages (ARC-8). Read as text,
// as ci.test.ts reads ci.yml: these lines are what GitHub runs.
const alpha = readFileSync(".github/workflows/alpha.yml", "utf8");
const pages = readFileSync(".github/workflows/pages.yml", "utf8");

/** The `run:` line of the step named `name`, and the step's text. */
const step = (workflow: string, name: string) => {
  const start = workflow.search(new RegExp(`^ {6}- name: ${name}$`, "m"));
  expect(start, `step ${name}`).toBeGreaterThan(-1);
  const rest = workflow.slice(start + 1);
  const end = rest.search(/^ {6}- /m);
  return end === -1 ? rest : rest.slice(0, end);
};

const position = (workflow: string, name: string) =>
  workflow.search(new RegExp(`^ {6}- name: ${name}$`, "m"));

describe("the Alpha workflow", () => {
  it("runs on every push to main, one run at a time, and may write tags and releases", () => {
    expect(alpha).toMatch(/^on:\n {2}push:\n {4}branches: \[main\]\n\n/m);
    expect(alpha).toMatch(/^permissions:\n {2}contents: write\n/m);
    expect(alpha).toMatch(/^concurrency:\n {2}group: alpha\n {2}cancel-in-progress: false\n/m);
    expect(alpha).toMatch(/fetch-depth: 0/);
  });

  it("plans first, and does the rest only when the product changed", () => {
    expect(step(alpha, "Plan the alpha")).toMatch(
      /id: plan\n\s+run: node scripts\/release\/plan\.mjs >> "\$GITHUB_OUTPUT"$/m,
    );
    for (const name of ["Install dependencies", "Build", "Lint", "Release notes", "Sign", "Release"]) {
      expect(step(alpha, name)).toMatch(/if: steps\.plan\.outputs\.release == 'true'$/m);
      expect(position(alpha, name)).toBeGreaterThan(position(alpha, "Plan the alpha"));
    }
  });

  it("builds for the planned tag and lints the build as a self-hosted add-on", () => {
    const build = step(alpha, "Build");
    expect(build).toMatch(/ARC_RELEASE: \$\{\{ steps\.plan\.outputs\.tag \}\}$/m);
    expect(build).toMatch(/run: pnpm build$/m);
    expect(step(alpha, "Lint")).toMatch(
      /run: pnpm exec web-ext lint --self-hosted --source-dir \.output\/firefox-mv3$/m,
    );
  });

  it("signs with the secrets factory/CONFIG.md names, after the lint", () => {
    const sign = step(alpha, "Sign");
    expect(sign).toMatch(/WEB_EXT_API_KEY: \$\{\{ secrets\.WEB_EXT_API_KEY \}\}$/m);
    expect(sign).toMatch(/WEB_EXT_API_SECRET: \$\{\{ secrets\.WEB_EXT_API_SECRET \}\}$/m);
    expect(sign).toMatch(
      /run: node scripts\/release\/sign\.mjs --source-dir \.output\/firefox-mv3 --artifacts-dir web-ext-artifacts$/m,
    );
    expect(position(alpha, "Sign")).toBeGreaterThan(position(alpha, "Lint"));
  });

  it("tags the pushed commit and creates a prerelease with the signed file and the notes", () => {
    expect(step(alpha, "Release notes")).toMatch(/run: node scripts\/release\/notes\.mjs > notes\.md$/m);
    const release = step(alpha, "Release");
    expect(release).toMatch(/TAG: \$\{\{ steps\.plan\.outputs\.tag \}\}$/m);
    expect(release).toMatch(/GH_TOKEN: \$\{\{ github\.token \}\}$/m);
    expect(release).toMatch(
      /run: gh release create "\$TAG" web-ext-artifacts\/\*\.xpi --target "\$GITHUB_SHA" --title "\$TAG" --notes-file notes\.md --prerelease$/m,
    );
    expect(position(alpha, "Release")).toBeGreaterThan(position(alpha, "Sign"));
  });

  it("passes values to the shell as variables, never as code", () => {
    expect(alpha).not.toMatch(/run: .*\$\{\{/);
  });
});

describe("the Pages workflow's release pages", () => {
  it("deploys again when an Alpha run succeeds", () => {
    expect(pages).toMatch(/^ {2}workflow_run:\n {4}workflows: \[Alpha\]\n {4}types: \[completed\]$/m);
    expect(pages).toMatch(
      /if: github\.event_name != 'workflow_run' \|\| github\.event\.workflow_run\.conclusion == 'success'$/m,
    );
  });

  it("writes the release pages from the GitHub releases and publishes the result", () => {
    expect(step(pages, "Fetch the releases")).toMatch(
      /run: gh api --paginate --slurp "repos\/\$GITHUB_REPOSITORY\/releases\?per_page=100" > releases\.json$/m,
    );
    expect(step(pages, "Write the release pages")).toMatch(
      /run: node scripts\/release\/site\.mjs --releases releases\.json --out _site$/m,
    );
    expect(pages).toMatch(/uses: actions\/upload-pages-artifact@.*\n\s+with:\n\s+path: _site\n/);
    expect(position(pages, "Write the release pages")).toBeGreaterThan(
      position(pages, "Fetch the releases"),
    );
  });

  it("passes values to the shell as variables, never as code", () => {
    expect(pages).not.toMatch(/run: .*\$\{\{/);
  });
});
