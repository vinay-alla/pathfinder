import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";
import { health } from "./services/health.js";
import { logError, requestId, requestLog } from "./services/log.js";
import { browserReportOrigin } from "./services/monitoring.js";
import { countFeatures } from "./services/usage.js";
import authRoutes from "./routes/auth.js";
import socialRoutes from "./routes/social.js";
import aiRoutes from "./routes/ai.js";
import dashboardRoutes from "./routes/dashboard.js";
import resumeRoutes from "./routes/resume.js";
import recruiterRoutes from "./routes/recruiter.js";
import communicationRoutes from "./routes/communication.js";
import projectRoutes from "./routes/projects.js";
import learnRoutes from "./routes/learn.js";
import dsaRoutes from "./routes/dsa.js";
import accountRoutes from "./routes/account.js";
import adminRoutes from "./routes/admin.js";
import collegeRoutes from "./routes/college.js";
import mentorRoutes from "./routes/mentor.js";
import networkRoutes from "./routes/network.js";
import bankRoutes from "./routes/bank.js";
import jobRoutes from "./routes/jobs.js";
import progressRoutes from "./routes/progress.js";
import marketRoutes from "./routes/market.js";
import profileRoutes from "./routes/profiles.js";
import internalRoutes from "./routes/internal.js";
import usageRoutes from "./routes/usage.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_DIST = path.resolve(here, "../../client/dist");

const limiter = (windowMin, max, message, options) =>
  rateLimit({ windowMs: windowMin * 60_000, limit: max, standardHeaders: "draft-7", legacyHeaders: false, message: { error: message }, ...options });

export function createApp({ rateLimits = true } = {}) {
  const app = express();
  // Behind Render/Railway/Nginx the client IP comes from X-Forwarded-For
  app.set("trust proxy", 1);
  app.use("/api", requestLog());

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "https://accounts.google.com/gsi/client", "https://appleid.cdn-apple.com"],
          styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://accounts.google.com/gsi/style"],
          fontSrc: ["'self'", "https://fonts.gstatic.com"],
          imgSrc: ["'self'", "data:", "https://avatars.githubusercontent.com"],
          connectSrc: ["'self'", "https://accounts.google.com/gsi/", ...[browserReportOrigin()].filter(Boolean)],
          frameSrc: ["https://accounts.google.com/gsi/", "https://appleid.apple.com"],
          frameAncestors: ["'none'"],
          // Hosts terminate HTTPS themselves; forcing upgrades breaks plain-http installs (e.g. Docker on a LAN)
          upgradeInsecureRequests: null,
        },
      },
      // Google and Apple sign in through a popup that must be able to report back to this page
      crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
      // Google checks which site its button is on. Other sites only ever get our origin, never the
      // path or query (reset and sign-in links carry tokens there).
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    })
  );
  app.use(compression());
  if (process.env.CLIENT_ORIGIN) app.use("/api", cors({ origin: process.env.CLIENT_ORIGIN.split(",").map((s) => s.trim()), credentials: true }));
  // Replies depend on the session cookie, so nothing in between may store them
  app.use("/api", (_req, res, next) => {
    res.set("Cache-Control", "private, no-cache");
    next();
  });
  app.use(express.json({ limit: "1mb" }));

  if (rateLimits) {
    // Brute-force protection on sign-in/sign-up, and a cap on AI calls to protect the AI provider quota
    // A whole campus can share one address, so guesses are limited per account and address, with a
    // higher ceiling for the address as a whole
    app.use(
      "/api/auth/login",
      limiter(15, 10, "Too many attempts for this account. Please wait 15 minutes and try again.", {
        skipSuccessfulRequests: true,
        keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.email || "").trim().toLowerCase().slice(0, 120)}`,
      })
    );
    app.use(["/api/auth/login", "/api/auth/register", "/api/auth/forgot", "/api/auth/reset", "/api/auth/google", "/api/auth/apple", "/api/auth/email-link"], limiter(15, 200, "Too many attempts. Please wait a few minutes and try again."));
    app.use(["/api/ai", "/api/communication", "/api/projects/recommend", "/api/resume/rewrite", "/api/resume/score", "/api/learn", "/api/bank"], limiter(1, 40, "You're going a bit fast. Please wait a minute."));
    app.use("/api", limiter(1, 300, "Too many requests. Please slow down."));
  }

  // Used by the hosting platform's health check: 503 tells it to restart/hold traffic
  app.get("/api/health", async (_req, res) => {
    const h = await health();
    res.status(h.ok ? 200 : 503).json(h);
  });
  app.use(countFeatures);
  app.use("/api/usage", usageRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/auth", socialRoutes);
  app.use("/api/account", accountRoutes);
  app.use("/api/admin", adminRoutes);
  app.use("/api/ai", aiRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/resume", resumeRoutes);
  app.use("/api/recruiter", recruiterRoutes);
  app.use("/api/communication", communicationRoutes);
  app.use("/api/projects", projectRoutes);
  app.use("/api/learn", learnRoutes);
  app.use("/api/college", collegeRoutes);
  app.use("/api/mentor", mentorRoutes);
  app.use("/api/network", networkRoutes);
  app.use("/api/dsa", dsaRoutes);
  app.use("/api/bank", bankRoutes);
  app.use("/api/jobs", jobRoutes);
  app.use("/api/progress", progressRoutes);
  app.use("/api/market", marketRoutes);
  app.use("/api/profiles", profileRoutes);
  app.use("/api/internal", internalRoutes);
  app.use("/api", (_req, res) => res.status(404).json({ error: "Not found" }));

  // Production: serve the built React app and let it handle client-side routes
  if (fs.existsSync(path.join(CLIENT_DIST, "index.html"))) {
    // The practice code runner evaluates the student's code, so it gets its own locked-down policy
    app.use("/code-runner.worker.js", (_req, res, next) => {
      res.setHeader("Content-Security-Policy", "default-src 'none'; script-src 'self' 'unsafe-eval'");
      next();
    });
    // Python runs in Pyodide (WebAssembly), loaded from one pinned CDN path and nowhere else
    const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
    app.use("/python-runner.worker.js", (_req, res, next) => {
      res.setHeader("Content-Security-Policy", `default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' ${PYODIDE}; connect-src ${PYODIDE}`);
      next();
    });
    // Source maps are for Sentry only, even if deleting them after the upload failed
    app.use(/.*\.map$/, (_req, res) => res.status(404).end());
    app.use(
      express.static(CLIENT_DIST, {
        index: false,
        // Vite fingerprints files in /assets, so they can be cached forever; icons/manifest can't
        setHeaders: (res, file) =>
          res.setHeader("Cache-Control", file.includes(`${path.sep}assets${path.sep}`) ? "public, max-age=31536000, immutable" : "public, max-age=3600"),
      })
    );
    app.get(/.*/, (_req, res) => {
      res.set("Cache-Control", "no-cache");
      // root, not an absolute path: Express refuses absolute paths that pass through a dot-folder
      res.sendFile("index.html", { root: CLIENT_DIST });
    });
  }

  // Express 5 forwards async errors here
  app.use((err, req, res, _next) => {
    if (err.name === "AbortError" && res.destroyed) return; // they pressed Stop or left
    if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Invalid JSON body" });
    if (err.type === "entity.too.large") return res.status(413).json({ error: "Request is too large" });
    if (err.name === "CastError" || err.name === "ValidationError") return res.status(400).json({ error: "Invalid data" });
    logError(err, "request failed", { method: req.method, path: req.originalUrl.split("?")[0].slice(0, 200) });
    if (res.headersSent) return res.end();
    res.status(500).json({ error: "Something went wrong on the server", requestId: requestId() });
  });

  return app;
}
