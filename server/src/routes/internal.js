import crypto from "node:crypto";
import { Router } from "express";
import { serverChecks } from "../services/configChecks.js";
import { JOBS, runJob } from "../services/scheduler.js";

// Called by GitHub Actions on a schedule. The x-internal-cron-token header must match INTERNAL_CRON_TOKEN.
const router = Router();

const digest = (s) => crypto.createHash("sha256").update(String(s)).digest();

router.use((req, res, next) => {
  const token = process.env.INTERNAL_CRON_TOKEN;
  if (!token || token.length < 24) return res.status(503).json({ error: "Scheduled jobs aren't set up: INTERNAL_CRON_TOKEN needs at least 24 characters" });
  if (!crypto.timingSafeEqual(digest(token), digest(req.get("x-internal-cron-token") || ""))) return res.status(401).json({ error: "Wrong token" });
  next();
});

router.post("/jobs/:name", async (req, res) => {
  if (!Object.hasOwn(JOBS, req.params.name)) return res.status(404).json({ error: "Unknown job" });
  const r = await runJob(req.params.name, { trigger: "schedule" });
  res.status(r.busy ? 409 : r.ok ? 200 : 500).json(r);
});

// Is this server's own configuration right? Says pass, fail or "not set" and never a value.
router.post("/config-check", async (_req, res) => res.json({ checks: await serverChecks() }));

export default router;
