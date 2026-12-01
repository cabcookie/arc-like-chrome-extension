// The clean-exit check of the harness's quit() (ARC-90). Firefox quit cleanly
// when its process exited with code 0, no signal ended it, and its crash
// reporter, which the harness turns on, left no report in the profile.

import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

/** How the Firefox process ended, and the crash reports it left in the profile. */
export interface QuitResult {
  code: number | null;
  signal: string | null;
  crashReports: string[];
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

/** Throws unless Firefox exited with code 0, by no signal, and left no crash report. */
export function checkCleanExit({ code, signal, crashReports }: QuitResult): void {
  const problems = [
    ...(signal !== null ? [`the signal ${signal} ended it`] : code !== 0 ? [`it exited with exit code ${code}`] : []),
    ...(crashReports.length > 0 ? [`it left crash reports: ${crashReports.join(", ")}`] : []),
  ];
  if (problems.length > 0) throw new Error(`Firefox did not quit cleanly: ${problems.join("; ")}`);
}
