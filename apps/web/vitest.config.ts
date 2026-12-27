import { defineConfig } from "vitest/config"

// Its own file, so the tests start without the plugins the app needs.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: { include: ["src/**/*.test.ts"], silent: "passed-only" },
})
