import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkCleanExit, crashReports, waitForExit } from "./quit";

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

  it("fails on a hang, and names how long Firefox did not exit", () => {
    expect(() => checkCleanExit({ code: null, signal: "SIGABRT", crashReports: [], hungFor: 30_000 })).toThrow(
      /did not exit within 30 s/,
    );
  });
});

describe("the harness's wait for Firefox to exit", () => {
  it("resolves with how Firefox exited when it exits in time, and stops nothing", async () => {
    let stopped = false;
    const result = await waitForExit(Promise.resolve({ code: 0, signal: null }), 1000, () => (stopped = true));
    expect(result).toEqual({ code: 0, signal: null });
    expect(stopped).toBe(false);
  });

  it("stops a Firefox that does not exit in time and reports the hang", async () => {
    let exit: (end: { code: number | null; signal: string | null }) => void = () => undefined;
    const exited = new Promise<{ code: number | null; signal: string | null }>((resolve) => (exit = resolve));
    const result = await waitForExit(exited, 20, () => exit({ code: null, signal: "SIGABRT" }));
    expect(result).toEqual({ code: null, signal: "SIGABRT", hungFor: 20 });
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
