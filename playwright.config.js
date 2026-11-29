import { defineConfig } from "@playwright/test";
const port = 4287;
export default defineConfig({
  testDir: "./tests/browser",
  workers: 2,
  retries: 0,
  reporter: "list",
  timeout: 30000,
  use: {
    baseURL: "http://127.0.0.1:" + port,
    channel: process.env.HAWA_BROWSER || undefined,
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node server.js",
    env: {
      PORT: String(port),
      TURSO_DATABASE_URL: "file::memory:",
      GEMINI_API_KEY: "",
    },
    url: "http://127.0.0.1:" + port,
    reuseExistingServer: false,
  },
});
