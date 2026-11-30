import { defineConfig } from "vitest/config";

// The Firefox tests (ARC-3, docs/testing.md): each file starts its own
// headless Firefox with the built extension. One file at a time, so the
// Firefox instances do not compete for the machine.
export default defineConfig({
  test: {
    include: ["tests/firefox/**/*.firefox.test.ts"],
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
