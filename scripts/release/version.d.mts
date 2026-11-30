// Types of version.mjs, for wxt.config.ts.

export type Channel = "alpha" | "beta" | "stable";

export interface Release {
  tag: string;
  channel: Channel;
  base: string;
  number: number | null;
  version: string;
  versionName: string;
}

export function parseTag(tag: string): Release | null;
export function nextAlphaTag(base: string, tags: string[]): string;
