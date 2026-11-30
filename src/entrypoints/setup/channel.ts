// The channel this build is for, set by wxt.config.ts from ARC_RELEASE.

import type { BuildChannel } from "./steps";

declare const __ARC_CHANNEL__: BuildChannel;

export const BUILD_CHANNEL: BuildChannel = __ARC_CHANNEL__;
