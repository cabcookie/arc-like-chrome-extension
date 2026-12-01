import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkCleanExit, crashReports } from "./quit";

// The pure part of the harness's quit() (ARC-90): Firefox quit cleanly when
// its process exited with code 0, no signal ended it, and its crash reporter
// left no report in the profile.
describe("the harness's clean-exit check", () => {
  it("accepts exit code 0 with no crash report", () => {
    expect(() => checkCleanExit({ code: 0, signal: null, crashReports: [] })).not.toThrow();
  });

  it("fails on another exit code", () => {
    expect(() => checkCleanExit({ code: 11, signal: null, crashReports: [] })).toThrow(/exit code 11/);
  });

  it("fails when a signal ended Firefox", () => {
    expect(() => checkCleanExit({ code: null, signal: "SIGSEGV", crashReports: [] })).toThrow(/SIGSEGV/);
  });

  it("fails when the crash reporter left a report, and names it", () => {
    expect(() => checkCleanExit({ code: 0, signal: null, crashReports: ["minidumps/abc.dmp"] })).toThrow(
      /minidumps\/abc\.dmp/,
    );
  });
});

describe("the crash reports in a profile", () => {
  let profile: string;

  afterEach(() => rmSync(profile, { recursive: true, force: true }));

  it("finds none in a profile without crash folders", () => {
    profile = mkdtempSync(join(tmpdir(), "arc-quit-"));
    expect(crashReports(profile)).toEqual([]);
  });

  it("lists the minidumps and the pending crash reports", () => {
    profile = mkdtempSync(join(tmpdir(), "arc-quit-"));
    mkdirSync(join(profile, "minidumps"));
    writeFileSync(join(profile, "minidumps", "abc.dmp"), "");
    mkdirSync(join(profile, "Crash Reports", "pending"), { recursive: true });
    writeFileSync(join(profile, "Crash Reports", "pending", "def.dmp"), "");
    expect(crashReports(profile)).toEqual(["minidumps/abc.dmp", "Crash Reports/pending/def.dmp"]);
  });
});
