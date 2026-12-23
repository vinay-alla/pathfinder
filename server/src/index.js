import { migrate } from "./services/migrate.js";
import { connectDB, disconnectDB } from "./db.js";
import { providerLabel } from "./services/llm/index.js";
import { createApp } from "./app.js";
import { log } from "./services/log.js";
import { flushReports, startMonitoring } from "./services/monitoring.js";
import { flushUsage } from "./services/usage.js";
import { startScheduler } from "./services/scheduler.js";
import { cacheStatus, closeCache, connectCache } from "./services/cache.js";
import { attachRealtime, closeRealtime } from "./realtime.js";

const production = process.env.NODE_ENV === "production";

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  if (production) {
    console.error("JWT_SECRET must be set to a random string of at least 32 characters in production.");
    process.exit(1);
  }
  console.warn("JWT_SECRET not set, using an insecure development secret");
  process.env.JWT_SECRET ||= "dev-only-secret-do-not-use-in-production";
}
if (production && !process.env.APP_URL) console.warn("APP_URL is not set: password reset emails are disabled until it is.");
if (production && !process.env.MONGODB_URI) {
  console.error("MONGODB_URI must be set in production (e.g. a free MongoDB Atlas cluster).");
  process.exit(1);
}

const reporting = await startMonitoring();
const app = createApp();
const port = process.env.PORT || 5000;

try {
  await connectDB();
  await migrate();
} catch (err) {
  console.error("Could not connect to MongoDB:", err.message);
  process.exit(1);
}

await connectCache();

const server = app.listen(port, () => {
  log.info(`Pathfinder running on http://localhost:${port}`);
  log.info({ ai: providerLabel(), errorReports: reporting ? "Sentry" : "off", cache: cacheStatus() }, "services");
});
// Node hangs up on idle connections after 5 seconds. The host's proxy keeps them for reuse, and one
// that is closed just as it's reused shows up as a failed request, so outlast the proxy.
server.keepAliveTimeout = 120_000;
server.headersTimeout = 125_000;
await attachRealtime(server);
const stopScheduler = startScheduler();

let closing = false;
for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, async () => {
    if (closing) return;
    closing = true;
    stopScheduler();
    await closeRealtime(); // also closes the HTTP server
    server.close();
    await Promise.allSettled([flushUsage(), flushReports()]);
    await closeCache();
    await disconnectDB();
    process.exit(0);
  });
}
