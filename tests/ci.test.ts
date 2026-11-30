import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// The CI workflow (ARC-2): `pnpm gates` on every PR and every push to main,
// and the `changes` check against the PR's base. Read as text: the
// repository has no YAML parser, and these lines are what GitHub reads.
const WORKFLOWS = ".github/workflows";
const ci = readFileSync(join(WORKFLOWS, "ci.yml"), "utf8");

/** The text of one job: from `  <name>:` to the next job or the end. */
const job = (name: string) => {
  const start = ci.search(new RegExp(`^  ${name}:\\n`, "m"));
  expect(start, `job ${name}`).toBeGreaterThan(-1);
  const rest = ci.slice(start + 1);
  const end = rest.search(/^ {2}[\w-]+:\n/m);
  return end === -1 ? rest : rest.slice(0, end);
};

describe("the CI workflow", () => {
  it("runs on every pull request and on every push to main", () => {
    expect(ci).toMatch(/^on:\n {2}pull_request:\n {2}push:\n {4}branches: \[main\]\n/m);
  });

  it("reads the repository only", () => {
    expect(ci).toMatch(/^permissions:\n {2}contents: read\n/m);
  });

  it("runs pnpm gates on the full history, with the locked dependencies", () => {
    const gates = job("gates");
    expect(gates).toMatch(/fetch-depth: 0/);
    expect(gates).toMatch(/pnpm install --frozen-lockfile/);
    expect(gates).toMatch(/run: pnpm gates$/m);
  });

  it("installs an exact pnpm version for the gate, and Node 22 for both jobs", () => {
    expect(job("gates")).toMatch(/npm install --global pnpm@\d+\.\d+\.\d+$/m);
    for (const name of ["gates", "changes"]) {
      expect(job(name)).toMatch(/node-version: 22$/m);
    }
  });

  it("checks test changes and change fragments against the PR's base, on PRs only", () => {
    const changes = job("changes");
    expect(changes).toMatch(/if: github\.event_name == 'pull_request'/);
    expect(changes).toMatch(/fetch-depth: 0/);
    // The base branch's name reaches the shell as a variable, never as code.
    expect(changes).toMatch(/^ {6}BASE: origin\/\$\{\{ github\.base_ref \}\}$/m);
    expect(changes).toMatch(/run: node scripts\/test-changes\.mjs --base "\$BASE"$/m);
    expect(changes).toMatch(/run: node scripts\/changes\.mjs --base "\$BASE"$/m);
    expect(changes).not.toMatch(/run: .*\$\{\{/);
  });
});

describe("every workflow", () => {
  for (const file of readdirSync(WORKFLOWS)) {
    it(`${file} pins every action to an exact version`, () => {
      const text = readFileSync(join(WORKFLOWS, file), "utf8");
      const uses = [...text.matchAll(/uses: (\S+)/g)].map((match) => match[1]);
      expect(uses.length).toBeGreaterThan(0);
      for (const action of uses) {
        expect(action).toMatch(/^[\w.-]+\/[\w./-]+@(?:v\d+\.\d+\.\d+|[0-9a-f]{40})$/);
      }
    });
  }
});
