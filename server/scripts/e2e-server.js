// Starts a throwaway Pathfinder for end-to-end tests and screenshots: an in-memory MongoDB with
// the demo accounts seeded, offline AI samples (deterministic), and the built client.
//
//   npm run build --prefix client && node server/scripts/e2e-server.js     (PORT defaults to 5055)
import { connectDB, disconnectDB } from "../src/db.js";
import { seedDemo } from "../src/seed.js";
import { createApp } from "../src/app.js";
import { attachRealtime } from "../src/realtime.js";
import { setFeeds, withFakeOutside } from "./fake-outside.js";

process.env.JWT_SECRET ||= "e2e-only-secret-not-for-production-use-0000";
process.env.LLM_PROVIDER ||= "none";
process.env.RECRUITER_SIGNUP_CODE ||= "PATHFINDER-DEMO";

await connectDB({ ephemeral: true });
await seedDemo({ log: () => {} });
await setFeeds(true);
const port = Number(process.env.PORT || 5055);
const server = withFakeOutside(createApp({ rateLimits: false })).listen(port, () => console.log(`e2e server ready on http://localhost:${port}`));
await attachRealtime(server);

for (const sig of ["SIGINT", "SIGTERM"]) {
  process.on(sig, async () => {
    server.close();
    await disconnectDB();
    process.exit(0);
  });
}
