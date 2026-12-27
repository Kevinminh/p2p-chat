import { defineConfig } from "vitest/config"

/** Only the server code. The page itself is tested in real browsers, in `e2e`. */
export default defineConfig({ test: { include: ["src/**/*.test.ts"] } })
