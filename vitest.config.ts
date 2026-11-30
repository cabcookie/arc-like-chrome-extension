import { defineConfig } from "vitest/config";

// The unit tests. The Firefox tests (`*.firefox.test.ts`) need the built
// extension in a real Firefox and run with `pnpm test:firefox` instead.
export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    exclude: ["**/node_modules/**", "tests/**/*.firefox.test.ts"],
    testTimeout: 60_000,
  },
});
