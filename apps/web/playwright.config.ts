import { defineConfig, devices } from "@playwright/test"

export default defineConfig({
  testDir: "e2e",
  outputDir: "node_modules/.playwright",
  fullyParallel: true,
  use: {
    ...devices["Desktop Chrome"],
    // Chrome as it is on your computer, so there is no browser to download.
    channel: "chrome",
    baseURL: "http://localhost:3000",
  },
  webServer: [
    {
      command: "pnpm dev",
      url: "http://localhost:3000",
      reuseExistingServer: true,
    },
    {
      command: "pnpm --filter signaling dev",
      port: 8787,
      reuseExistingServer: true,
    },
  ],
})
