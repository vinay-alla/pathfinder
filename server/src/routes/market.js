import { Router } from "express";
import { marketFilter, marketJobs, marketStatus, publicMarketJob } from "../services/jobFeeds/index.js";

// Live listings, open to everyone. Remotive's terms don't allow showing its jobs only to people
// who sign up, so nothing here may ask for an account.
import { demandFor } from "../services/skillDemand.js";
import { ROLE_NAMES } from "../services/skills.js";

const router = Router();
const PAGE = 20;

router.get("/jobs", async (req, res) => {
  const [all, status] = await Promise.all([marketJobs(), marketStatus()]);
  const source = typeof req.query.source === "string" ? req.query.source : "";
  const list = all.filter((j) => !source || j.source === source).filter(marketFilter(req.query));
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  res.set("Cache-Control", "no-cache");
  res.json({ total: list.length, page, pages: Math.max(1, Math.ceil(list.length / PAGE)), jobs: list.slice((page - 1) * PAGE, page * PAGE).map(publicMarketJob), market: status });
});

router.get("/demand", async (req, res) => {
  const role = ROLE_NAMES.includes(req.query.role) ? req.query.role : "";
  res.set("Cache-Control", "no-cache");
  res.json(await demandFor(role));
});

export default router;
