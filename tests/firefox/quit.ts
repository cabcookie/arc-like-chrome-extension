// The clean-exit check of the harness's quit() (ARC-90). Firefox quit cleanly
// when it exited in time, with code 0 and by no signal, and its crash
// reporter, which the harness turns on, left no report in the profile. A
// Firefox that hangs on quit is stopped, so a test fails instead of waiting
// for Firefox's own shutdown watchdog.

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** How the Firefox process ended. */
export interface Exit {
  code: number | null;
  signal: string | null;
  /** How long, in milliseconds, Firefox did not exit before the harness stopped it; absent when it exited in time. */
  hungFor?: number;
}

/** How the Firefox process ended, and the crash reports it left in the profile. */
export interface QuitResult extends Exit {
  crashReports: string[];
}

/**
 * Resolves with how Firefox exited. When it has not exited within `timeoutMs`,
 * calls `stop`, which must end the process, and reports the hang.
 */
export async function waitForExit(
  exited: Promise<Exit>,
  timeoutMs: number,
  stop: () => void,
): Promise<Exit> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const hung = new Promise<"hung">((resolve) => (timer = setTimeout(() => resolve("hung"), timeoutMs)));
  const first = await Promise.race([exited, hung]);
  clearTimeout(timer);
  if (first !== "hung") return first;
  stop();
  return { ...(await exited), hungFor: timeoutMs };
}

/** Where Firefox's crash reporter writes a report: a crash's minidump, and a report waiting to be sent. */
const CRASH_FOLDERS = ["minidumps", "Crash Reports/pending"];

/** The crash reports in the profile, each as its path inside the profile. */
export function crashReports(profile: string): string[] {
  return CRASH_FOLDERS.flatMap((folder) => {
    const path = join(profile, folder);
    return existsSync(path) ? readdirSync(path).map((file) => `${folder}/${file}`) : [];
  });
}

/** Throws unless Firefox exited in time, with code 0, by no signal, and left no crash report. */
export function checkCleanExit({ code, signal, crashReports, hungFor }: QuitResult): void {
  const problems = [
    ...(hungFor !== undefined ? [`it did not exit within ${hungFor / 1000} s and the harness stopped it`] : []),
    ...(signal !== null ? [`the signal ${signal} ended it`] : code !== 0 ? [`it exited with exit code ${code}`] : []),
    ...(crashReports.length > 0 ? [`it left crash reports: ${crashReports.join(", ")}`] : []),
  ];
  if (problems.length > 0) throw new Error(`Firefox did not quit cleanly: ${problems.join("; ")}`);
}
