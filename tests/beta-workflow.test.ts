import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The Beta workflow (ARC-57). Read as text, as alpha-workflow.test.ts reads
// alpha.yml: these lines are what GitHub runs.
const beta = readFileSync(".github/workflows/beta.yml", "utf8");
const pages = readFileSync(".github/workflows/pages.yml", "utf8");

/** The text of the step named `name`. */
const step = (workflow: string, name: string) => {
  const start = workflow.search(new RegExp(`^ {6}- name: ${name}$`, "m"));
  expect(start, `step ${name}`).toBeGreaterThan(-1);
  const rest = workflow.slice(start + 1);
  const end = rest.search(/^ {6}- /m);
  return end === -1 ? rest : rest.slice(0, end);
};

const position = (workflow: string, name: string) =>
  workflow.search(new RegExp(`^ {6}- name: ${name}$`, "m"));

const ON_TAG = "if: github.event_name == 'push'";
const ON_PULL_REQUEST = "if: github.event_name != 'push'";

describe("the Beta workflow", () => {
  it("runs when a beta tag is pushed, and as a dry run on every pull request", () => {
    expect(beta).toMatch(/^name: Beta$/m);
    expect(beta).toMatch(/^on:\n {2}push:\n {4}tags: \["v\*-beta\.\*"\]\n {2}pull_request:\n/m);
    expect(beta).toMatch(/^permissions:\n {2}contents: write\n/m);
    expect(beta).toMatch(/fetch-depth: 0/);
  });

  it("runs one beta at a time, and does not queue pull requests behind it", () => {
    expect(beta).toMatch(
      /^concurrency:\n {2}group: \$\{\{ github\.event_name == 'push' && 'beta' \|\| format\('beta-dry-run-\{0\}', github\.ref\) \}\}\n {2}cancel-in-progress: false\n/m,
    );
  });

  it("plans the pushed tag, or the next beta in a dry run, before anything else", () => {
    const plan = step(beta, "Plan the beta");
    expect(plan).toMatch(/id: plan$/m);
    expect(plan).toMatch(/EVENT: \$\{\{ github\.event_name \}\}$/m);
    expect(plan).toMatch(/TAG: \$\{\{ github\.ref_name \}\}$/m);
    expect(plan).toMatch(/node scripts\/release\/beta\.mjs --tag "\$TAG" >> "\$GITHUB_OUTPUT"$/m);
    expect(plan).toMatch(/node scripts\/release\/beta\.mjs --dry-run >> "\$GITHUB_OUTPUT"$/m);
    for (const name of ["Install dependencies", "Build", "Lint", "Sign", "Release"]) {
      expect(position(beta, name), name).toBeGreaterThan(position(beta, "Plan the beta"));
    }
  });

  it("builds the beta channel for the planned tag and lints it as a self-hosted add-on", () => {
    const build = step(beta, "Build");
    expect(build).toMatch(/ARC_RELEASE: \$\{\{ steps\.plan\.outputs\.tag \}\}$/m);
    expect(build).toMatch(/run: pnpm build$/m);
    expect(step(beta, "Lint")).toMatch(
      /run: pnpm exec web-ext lint --self-hosted --source-dir \.output\/firefox-mv3$/m,
    );
  });

  it("signs with the alpha's secrets only for a pushed tag, and only shows the command on pull requests", () => {
    const sign = step(beta, "Sign");
    expect(sign).toContain(ON_TAG);
    expect(sign).toMatch(/WEB_EXT_API_KEY: \$\{\{ secrets\.WEB_EXT_API_KEY \}\}$/m);
    expect(sign).toMatch(/WEB_EXT_API_SECRET: \$\{\{ secrets\.WEB_EXT_API_SECRET \}\}$/m);
    expect(sign).toMatch(
      /run: node scripts\/release\/sign\.mjs --source-dir \.output\/firefox-mv3 --artifacts-dir web-ext-artifacts$/m,
    );
    const dryRun = step(beta, "Sign \\(dry run\\)");
    expect(dryRun).toContain(ON_PULL_REQUEST);
    expect(dryRun).not.toMatch(/secrets\./);
    expect(dryRun).toMatch(
      /run: node scripts\/release\/sign\.mjs --dry-run --source-dir \.output\/firefox-mv3 --artifacts-dir web-ext-artifacts$/m,
    );
    // The secrets appear in the Sign step and nowhere else.
    expect(beta.match(/secrets\./g)).toHaveLength(2);
    expect(position(beta, "Sign")).toBeGreaterThan(position(beta, "Lint"));
  });

  it("publishes the signed file as a prerelease of the pushed tag, with the curated notes", () => {
    const release = step(beta, "Release");
    expect(release).toContain(ON_TAG);
    expect(release).toMatch(/TAG: \$\{\{ steps\.plan\.outputs\.tag \}\}$/m);
    expect(release).toMatch(/NOTES: \$\{\{ steps\.plan\.outputs\.notes \}\}$/m);
    expect(release).toMatch(/GH_TOKEN: \$\{\{ github\.token \}\}$/m);
    expect(release).toMatch(
      /run: gh release create "\$TAG" web-ext-artifacts\/\*\.xpi --verify-tag --title "\$TAG" --notes-file "\$NOTES" --prerelease$/m,
    );
    expect(position(beta, "Release")).toBeGreaterThan(position(beta, "Sign"));
  });

  it("passes values to the shell as variables, never as code", () => {
    expect(beta).not.toMatch(/run: .*\$\{\{/);
    // Every expression is a YAML value (env, if, with), never a line of a script.
    for (const line of beta.split("\n").filter((l) => l.includes("${{"))) {
      expect(line).toMatch(/^\s*[A-Za-z_-]+: /);
    }
  });

  it("pins every action to an exact version", () => {
    const uses = [...beta.matchAll(/uses: (\S+)/g)].map((m) => m[1]);
    expect(uses.length).toBeGreaterThan(0);
    for (const action of uses) expect(action).toMatch(/@(v\d+\.\d+\.\d+|[0-9a-f]{40})$/);
  });
});

describe("the Pages workflow after a beta", () => {
  it("deploys again when a Beta run for a push succeeds, not after a pull request's dry run", () => {
    expect(pages).toMatch(/^ {2}workflow_run:\n {4}workflows: \[Beta\]\n {4}types: \[completed\]$/m);
    expect(pages).toMatch(
      /if: github\.event_name != 'workflow_run' \|\| \(github\.event\.workflow_run\.conclusion == 'success' && github\.event\.workflow_run\.event == 'push'\)$/m,
    );
  });
});

describe("docs/releases.md", () => {
  const docs = readFileSync("docs/releases.md", "utf8");

  it("covers the alpha and the beta step by step", () => {
    expect(docs).toMatch(/^## An unsigned alpha on every product change$/m);
    expect(docs).toMatch(/^## A beta for a planned release$/m);
    for (const heading of ["Cut the release branch", "Write the curated notes", "Tag the beta", "Fix a beta"]) {
      expect(docs, heading).toMatch(new RegExp(`^### \\d\\. ${heading}$`, "m"));
    }
  });

  it("names the commands pm runs to cut, tag and fix a beta", () => {
    expect(docs).toContain("git switch --create release/0.2 origin/main");
    expect(docs).toContain("node scripts/release/beta.mjs --next");
    expect(docs).toContain("git push origin v0.2.0-beta.1");
    expect(docs).toContain("git cherry-pick -x");
    expect(docs).toContain("release-notes/0.2.md");
  });

  it("explains that the alpha is unsigned and never uses addons.mozilla.org's signing budget (ARC-66)", () => {
    expect(docs).toMatch(/^## An unsigned alpha on every product change$/m);
    expect(docs).toContain("browse-like-with-arc-X.Y.Z-alpha.N.xpi");
    expect(docs).toContain("xpinstall.signatures.required");
    expect(docs).toContain("about:debugging");
    expect(docs).not.toContain("90 minutes apart");
    expect(docs).not.toContain("amo-throttle.json");
  });

  it("explains the signing budget, pm's three betas a day, and how to re-run a throttled beta (ARC-65, ARC-66)", () => {
    expect(docs).toMatch(/^### The signing budget$/m);
    expect(docs).toContain("24 submissions a day");
    expect(docs).toContain("https://github.com/mozilla/addons-server/blob/master/src/olympia/api/throttling.py");
    expect(docs).toContain("at most three betas a day");
    expect(docs).toContain("A re-run of a failed job is not a new beta");
    expect(docs).toMatch(/^### \d\. Re-run a throttled beta$/m);
    expect(docs).toContain("re-run the failed job");
  });
});
