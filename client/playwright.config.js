// End-to-end tests against a real server: in-memory MongoDB seeded with demo data, offline AI
// samples and the production client build (run `npm run build` first).
import { defineConfig, devices } from "@playwright/test";

const PORT = Number(process.env.E2E_PORT || 5055);

export default defineConfig({
  testDir: "e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Locally you can reuse an installed browser: PW_CHANNEL=chrome (or msedge)
    ...devices["Desktop Chrome"],
    channel: process.env.PW_CHANNEL || undefined,
  },
  webServer: {
    command: "node ../server/scripts/e2e-server.js",
    url: `http://localhost:${PORT}/api/health`,
    env: { PORT: String(PORT) },
    // Always a fresh, freshly seeded database: the flows change data (e.g. shortlisting)
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
