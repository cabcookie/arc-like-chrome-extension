import { defineConfig } from "wxt";

// The Firefox build, Manifest V3 (factory/decisions, ARC-1).
export default defineConfig({
  srcDir: "src",
  modules: ["@wxt-dev/module-svelte"],
  browser: "firefox",
  manifestVersion: 3,
  // No auto-imports: every use of `browser` must be an explicit import, so the
  // lint rule that keeps it inside src/adapters/ can see it.
  imports: false,
  manifest: {
    name: "Browse-like-with-Arc",
    description:
      "Arc's sidebar workflow in Firefox: pinned entries, temporary tabs and Spaces.",
    permissions: [],
    browser_specific_settings: {
      gecko: {
        strict_min_version: "140.0",
      },
    },
  },
});
