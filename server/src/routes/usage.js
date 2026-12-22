import { Router } from "express";
import { currentUser } from "../middleware/auth.js";
import { countView, optedOut } from "../services/usage.js";

// Counts a page view. Always answers the same way, whether or not anything was counted.
const router = Router();

router.post("/view", async (req, res) => {
  if (!optedOut(req)) countView(req.body?.path, await currentUser(req));
  res.status(204).end();
});

export default router;
