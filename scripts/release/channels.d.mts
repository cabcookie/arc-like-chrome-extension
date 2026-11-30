// Types of channels.mjs, for wxt.config.ts.
import type { Channel } from "./version.mjs";

export const SITE: string;
export const NAME: string;
export const CHANNELS: Record<Channel, { name: string; id: string; update_url?: string }>;
