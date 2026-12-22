import { Router } from "express";
import { marketFilter, marketJobs, marketStatus, publicMarketJob } from "../services/jobFeeds/index.js";

// Live listings, open to everyone. Remotive's terms don't allow showing its jobs only to people
// who sign up, so nothing here may ask for an account.
const router = Router();
const PAGE = 20;

router.get("/jobs", async (req, res) => {
  const [all, status] = await Promise.all([marketJobs(), marketStatus()]);
  const source = typeof req.query.source === "string" ? req.query.source : "";
  const list = all.filter((j) => !source || j.source === source).filter(marketFilter(req.query));
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  res.set("Cache-Control", "public, max-age=60");
  res.json({ total: list.length, page, pages: Math.max(1, Math.ceil(list.length / PAGE)), jobs: list.slice((page - 1) * PAGE, page * PAGE).map(publicMarketJob), market: status });
});

export default router;
