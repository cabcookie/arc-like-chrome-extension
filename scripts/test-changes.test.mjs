// Tests of repo:test-changes (scripts/test-changes.mjs): a branch that removes
// a test, skips one, removes an assertion or changes an expected value needs a
// `Test-change: <reason>` trailer in one of its commits (FACTORY.md, "Say why a
// test gets weaker"). Each test builds a small git repository with a `main`
// branch and a feature branch, and runs the check in it.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { isTestFile, parseReasons } from "./test-changes.mjs";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "test-changes.mjs");

const IDENTITY = ["-c", "user.name=Agent", "-c", "user.email=agent@example.com"];

/** Writes `files` ({ path: text, or null to delete }) into `dir`. */
const write = (dir, files) => {
  for (const [path, text] of Object.entries(files)) {
    if (text === null) {
      rmSync(join(dir, path));
    } else {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
  }
};

/**
 * A git repository whose `main` holds `before`; the branch `work` is checked
 * out on top of it. Returns `commit(files, message)` and `check(...args)`.
 */
const repository = (t, before) => {
  const dir = mkdtempSync(join(tmpdir(), "test-changes-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args) =>
    execFileSync("git", [...IDENTITY, ...args], { cwd: dir, encoding: "utf8" });
  git("init", "--quiet", "--initial-branch=main");
  write(dir, before);
  git("add", "--all");
  git("commit", "--quiet", "--message", "base");
  git("switch", "--quiet", "--create", "work");
  return {
    dir,
    write: (files) => write(dir, files),
    commit(files, message = "ARC-22: a change") {
      write(dir, files);
      git("add", "--all");
      git("commit", "--quiet", "--message", message);
    },
    check: (...args) =>
      spawnSync(process.execPath, [SCRIPT, "--base", "main", ...args], {
        cwd: dir,
        encoding: "utf8",
      }),
  };
};

const SUITE = `import { describe, expect, it } from "vitest";

describe("core", () => {
  it("answers ping", () => {
    expect(ping()).toBe("pong");
  });

  it("lists the steps", () => {
    expect(steps).toEqual([
      "pnpm typecheck",
      "pnpm lint",
    ]);
  });
});
`;

const NODE_SUITE = `import assert from "node:assert/strict";
import { test } from "node:test";

test("adds", () => {
  assert.equal(add(1, 2), 3);
  assert.deepEqual(list(), [1, 2]);
});
`;

const FILE = "tests/core.test.ts";

/** SUITE with `from` replaced by `to`. */
const suite = (from, to) => {
  assert.ok(SUITE.includes(from), `SUITE contains ${from}`);
  return SUITE.replace(from, to);
};

const ANSWERS_PING = `  it("answers ping", () => {
    expect(ping()).toBe("pong");
  });

`;

test("test files are those under tests/ and every *.test.* or *.spec.* file", () => {
  for (const path of [
    "tests/core/core.test.ts",
    "tests/helpers.ts",
    "scripts/decisions.test.mjs",
    "src/a.spec.ts",
  ]) {
    assert.equal(isTestFile(path), true, path);
  }
  for (const path of ["src/core/core.ts", "scripts/decisions.mjs", "site/tests.html"]) {
    assert.equal(isTestFile(path), false, path);
  }
});

test("a branch that weakens no test passes", (t) => {
  const repo = repository(t, { [FILE]: SUITE, "src/core.ts": "export const a = 1;\n" });
  repo.commit({
    [FILE]: `${SUITE.slice(0, -"});\n".length)}\n  it("answers pong", () => {\n    expect(pong()).toBe("ping");\n  });\n});\n`,
    "src/core.ts": "export const a = 2;\n",
  });
  const result = repo.check();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /no test removed, skipped or weakened/);
});

test("a removed test fails the check, naming the file, the line and the change", (t) => {
  const repo = repository(t, { [FILE]: SUITE });
  repo.commit({ [FILE]: suite(ANSWERS_PING, "") });
  const result = repo.check();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /tests\/core\.test\.ts:4: removes a test: it\("answers ping"/);
  assert.match(result.stderr, /tests\/core\.test\.ts:5: removes an assertion or changes an expected value: expect\(ping\(\)\)/);
  assert.match(result.stderr, /Test-change: <reason>/);
});

test("a deleted test file fails the check", (t) => {
  const repo = repository(t, { [FILE]: SUITE, "tests/node.test.mjs": NODE_SUITE });
  repo.commit({ "tests/node.test.mjs": null });
  const result = repo.check();
  assert.equal(result.status, 1);
  assert.match(result.stderr, /tests\/node\.test\.mjs:4: removes a test: test\("adds"/);
  assert.match(result.stderr, /tests\/node\.test\.mjs:5: removes an assertion .*assert\.equal/);
});

test("a test moved to another file is no removal", (t) => {
  const repo = repository(t, { [FILE]: SUITE });
  repo.commit({
    [FILE]: suite(ANSWERS_PING, ""),
    "tests/ping.test.ts": `import { describe, expect, it } from "vitest";\n\ndescribe("ping", () => {\n${ANSWERS_PING}});\n`,
  });
  const result = repo.check();
  assert.equal(result.status, 0, result.stderr);
});

test("every way of skipping a test fails the check", (t) => {
  for (const [from, to] of [
    ['it("answers ping"', 'it.skip("answers ping"'],
    ['it("answers ping"', 'xit("answers ping"'],
    ['it("answers ping"', 'it.todo("answers ping"'],
    ['it("answers ping"', 'it.only("answers ping"'],
    ['describe("core"', 'describe.skip("core"'],
    ['it("answers ping", () => {', 'it("answers ping", { skip: true }, () => {'],
    ['it("answers ping", () => {', 'it("answers ping", (t) => {\n    t.skip();'],
  ]) {
    const repo = repository(t, { [FILE]: SUITE });
    repo.commit({ [FILE]: suite(from, to) });
    const result = repo.check();
    assert.equal(result.status, 1, to);
    assert.match(result.stderr, /: skips a test: /, to);
  }
});

test("a removed assertion fails the check", (t) => {
  const repo = repository(t, { "tests/node.test.mjs": NODE_SUITE });
  repo.commit({
    "tests/node.test.mjs": NODE_SUITE.replace("  assert.deepEqual(list(), [1, 2]);\n", ""),
  });
  const result = repo.check();
  assert.equal(result.status, 1);
  assert.match(
    result.stderr,
    /tests\/node\.test\.mjs:6: removes an assertion or changes an expected value: assert\.deepEqual\(list\(\), \[1, 2\]\);/,
  );
});

test("a changed expected value fails the check, inside a multi-line assertion too", (t) => {
  for (const [from, to, line] of [
    ['toBe("pong")', 'toBe("pang")', 5],
    ['      "pnpm lint",\n', '      "pnpm format",\n', 11],
  ]) {
    const repo = repository(t, { [FILE]: SUITE });
    repo.commit({ [FILE]: suite(from, to) });
    const result = repo.check();
    assert.equal(result.status, 1, to);
    assert.match(
      result.stderr,
      new RegExp(`core\\.test\\.ts:${line}: removes an assertion or changes an expected value`),
      to,
    );
  }
});

test("an added expected value is no weakening", (t) => {
  const repo = repository(t, { [FILE]: SUITE });
  repo.commit({ [FILE]: suite('      "pnpm lint",\n', '      "pnpm lint",\n      "pnpm test",\n') });
  assert.equal(repo.check().status, 0);
});

test("test code inside a string is no test, no skip and no assertion", (t) => {
  const repo = repository(t, {
    "tests/cases.test.mjs": `const removed = ['it("old")', "expect(a).toBe(1)"];\n`,
  });
  repo.commit({
    "tests/cases.test.mjs": `const added = ['it.skip("new")', "xit(", "{ skip: true }"];\n`,
  });
  const result = repo.check();
  assert.equal(result.status, 0, result.stderr);
});

test("a change outside the test files is never flagged", (t) => {
  const repo = repository(t, { "src/core.ts": 'export const a = () => expect(1).toBe(1);\nit("x");\n' });
  repo.commit({ "src/core.ts": "export const a = 1;\n" });
  assert.equal(repo.check().status, 0);
});

test("uncommitted changes are checked too", (t) => {
  const repo = repository(t, { [FILE]: SUITE });
  repo.write({ [FILE]: suite(ANSWERS_PING, "") });
  assert.equal(repo.check().status, 1);
});

test("a Test-change trailer on one of the branch's commits lets the change pass and is printed", (t) => {
  const repo = repository(t, { [FILE]: SUITE });
  repo.commit({ "src/a.ts": "export {};\n" });
  repo.commit(
    { [FILE]: suite(ANSWERS_PING, "") },
    "ARC-22: drop the ping test\n\nTest-change: ping is gone with the old protocol; pong covers the reply",
  );
  const result = repo.check();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /tests\/core\.test\.ts:4: removes a test/);
  assert.match(result.stdout, /ping is gone with the old protocol; pong covers the reply/);
});

test("an empty Test-change reason is no reason", (t) => {
  const repo = repository(t, { [FILE]: SUITE });
  repo.commit({ [FILE]: suite(ANSWERS_PING, "") }, "ARC-22: x\n\nTest-change:   ");
  assert.equal(repo.check().status, 1);
});

test("parseReasons reads one reason per trailer, with its commit", () => {
  const log = "abc1234\treason one\x1freason two\nfff0000\t\n";
  assert.deepEqual(parseReasons(log), [
    { commit: "abc1234", reason: "reason one" },
    { commit: "abc1234", reason: "reason two" },
  ]);
});

test("a base that does not exist fails with a hint to fetch it", (t) => {
  const repo = repository(t, { [FILE]: SUITE });
  const result = spawnSync(process.execPath, [SCRIPT, "--base", "origin/nope"], {
    cwd: repo.dir,
    encoding: "utf8",
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /origin\/nope.*git fetch/s);
});
