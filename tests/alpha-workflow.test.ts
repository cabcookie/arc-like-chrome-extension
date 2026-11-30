import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The Alpha workflow and the website's release pages (ARC-8, ARC-65). Read as text,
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
  it("runs on every push to main and every 15 minutes, one run at a time, and may write tags and releases", () => {
    expect(alpha).toMatch(
      /^on:\n {2}push:\n {4}branches: \[main\]\n {2}schedule:\n {4}- cron: "\*\/15 \* \* \* \*"\n {2}workflow_dispatch:\n\n/m,
    );
    expect(alpha).toMatch(/^permissions:\n {2}contents: write\n {2}actions: write\n/m);
    expect(alpha).toMatch(/^concurrency:\n {2}group: alpha\n {2}cancel-in-progress: false\n/m);
    expect(alpha).toMatch(/fetch-depth: 0/);
  });

  it("plans first, from the last alpha's release and the last throttle, and does the rest only for an alpha", () => {
    const plan = step(alpha, "Plan the alpha");
    expect(plan).toMatch(/GH_TOKEN: \$\{\{ github\.token \}\}$/m);
    expect(plan).toMatch(/run: node scripts\/release\/plan\.mjs --throttle-file amo-throttle\.json >> "\$GITHUB_OUTPUT"$/m);
    const restore = step(alpha, "Restore the last throttle");
    expect(restore).toMatch(/uses: actions\/cache\/restore@v\d+\.\d+\.\d+$/m);
    expect(restore).toMatch(/path: amo-throttle\.json$/m);
    expect(restore).toMatch(/restore-keys: amo-throttle-$/m);
    expect(position(alpha, "Restore the last throttle")).toBeLessThan(position(alpha, "Plan the alpha"));
    for (const name of ["Install dependencies", "Build", "Lint", "Release notes", "Sign", "Release", "Website"]) {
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
      /run: node scripts\/release\/sign\.mjs --source-dir \.output\/firefox-mv3 --artifacts-dir web-ext-artifacts --throttle-file amo-throttle\.json$/m,
    );
    expect(position(alpha, "Sign")).toBeGreaterThan(position(alpha, "Lint"));
  });

  it("keeps a throttle's end for the next runs when the signing was throttled", () => {
    expect(step(alpha, "Sign")).toMatch(/id: sign$/m);
    const save = step(alpha, "Keep the throttle");
    expect(save).toMatch(/if: failure\(\) && steps\.sign\.outcome == 'failure' && hashFiles\('amo-throttle\.json'\) != ''$/m);
    expect(save).toMatch(/uses: actions\/cache\/save@v\d+\.\d+\.\d+$/m);
    expect(save).toMatch(/path: amo-throttle\.json$/m);
    expect(save).toMatch(/key: amo-throttle-\$\{\{ github\.run_id \}\}-\$\{\{ github\.run_attempt \}\}$/m);
    expect(position(alpha, "Keep the throttle")).toBeGreaterThan(position(alpha, "Sign"));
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

  it("deploys the website after a new alpha, and only then", () => {
    const website = step(alpha, "Website");
    expect(website).toMatch(/GH_TOKEN: \$\{\{ github\.token \}\}$/m);
    expect(website).toMatch(/run: gh workflow run pages\.yml --ref main$/m);
    expect(position(alpha, "Website")).toBeGreaterThan(position(alpha, "Release"));
    expect(pages).toMatch(/^ {2}workflow_run:\n {4}workflows: \[Beta\]\n/m);
  });

  it("passes values to the shell as variables, never as code", () => {
    expect(alpha).not.toMatch(/run: .*\$\{\{/);
  });
});

describe("the Pages workflow's release pages", () => {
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
