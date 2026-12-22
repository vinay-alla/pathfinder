import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// With Sentry's build settings, source maps are uploaded and then deleted, so stacks are readable
// there and the maps are never public
const { SENTRY_AUTH_TOKEN, SENTRY_ORG, SENTRY_PROJECT } = process.env;
const uploadMaps = Boolean(SENTRY_AUTH_TOKEN && SENTRY_ORG && SENTRY_PROJECT);
const sentry = async () => {
  if (!uploadMaps) return [];
  const { sentryVitePlugin } = await import("@sentry/vite-plugin");
  return sentryVitePlugin({
    authToken: SENTRY_AUTH_TOKEN,
    org: SENTRY_ORG,
    project: SENTRY_PROJECT,
    telemetry: false,
    sourcemaps: { filesToDeleteAfterUpload: ["dist/**/*.map"] },
    errorHandler: (e) => console.warn(`Source maps weren't uploaded: ${e.message}`), // never fails a deploy
  });
};

export default defineConfig({
  plugins: [react(), tailwindcss(), sentry()],
  build: { sourcemap: uploadMaps ? "hidden" : false },
  test: {
    environment: "jsdom",
    setupFiles: ["./test/setup.js"],
    include: ["test/**/*.test.{js,jsx}"],
  },
  server: {
    port: 5173,
    proxy: { "/api": { target: "http://localhost:5000", ws: true } },
  },
});
