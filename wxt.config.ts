import { defineConfig } from "wxt";
import { parseTag, type Channel } from "./scripts/release/version.mjs";

/** Where the website lives (factory/CONFIG.md). */
const SITE = "https://cabcookie.github.io/browse-like-with-arc";

// Each channel is its own add-on, so a channel never updates into another
// (factory/decisions, ARC-8). Alpha and beta update from the website; stable
// updates from addons.mozilla.org.
const CHANNELS: Record<Channel, { id: string; update_url?: string }> = {
  alpha: {
    id: "browse-like-with-arc-alpha@cabcookie.github.io",
    update_url: `${SITE}/updates/alpha.json`,
  },
  beta: {
    id: "browse-like-with-arc-beta@cabcookie.github.io",
    update_url: `${SITE}/updates/beta.json`,
  },
  stable: { id: "browse-like-with-arc@cabcookie.github.io" },
};

/**
 * The release a build is for: the tag in ARC_RELEASE (v0.1.0-alpha.4), or
 * none for a development build, which has no add-on id and the version in
 * package.json.
 */
const release = () => {
  const tag = process.env.ARC_RELEASE;
  if (!tag) return null;
  const parsed = parseTag(tag);
  if (!parsed) {
    throw new Error(`ARC_RELEASE="${tag}" is no release tag such as v0.1.0-alpha.4`);
  }
  return parsed;
};

// The Firefox build, Manifest V3 (factory/decisions, ARC-1).
export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-svelte"],
  browser: "firefox",
  manifestVersion: 3,
  // No auto-imports: every use of `browser` must be an explicit import, so the
  // lint rule that keeps it inside src/adapters/ can see it.
  imports: false,
  manifest: () => {
    const current = release();
    return {
      name: "Browse-like-with-Arc",
      description: "Brings the Arc browser's sidebar workflow to Firefox.",
      ...(current && { version: current.version }),
      permissions: [],
      browser_specific_settings: {
        gecko: {
          ...(current && CHANNELS[current.channel]),
          strict_min_version: "140.0",
          // Nothing leaves the device (GENESIS.md, principle 3).
          data_collection_permissions: { required: ["none"] },
        },
      },
    };
  },
  hooks: {
    // WXT drops version_name for Firefox; Firefox shows it, with the stage.
    "build:manifestGenerated": (_wxt, manifest) => {
      const current = release();
      if (current && current.versionName !== current.version) {
        manifest.version_name = current.versionName;
      }
    },
  },
});
