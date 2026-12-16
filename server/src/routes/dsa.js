import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { DSA_BY_ID, DSA_SHEET, DSA_TOPICS } from "../services/dsaSheet.js";

const router = Router();
router.use(requireAuth);

const STATUSES = ["todo", "attempted", "solved"];

router.get("/", (req, res) => {
  res.json({ problems: DSA_SHEET, topics: DSA_TOPICS, progress: req.user.dsa || {} });
});

// Update one problem: { status?, bookmarked?, notes? }
router.patch("/:id", async (req, res) => {
  const problem = DSA_BY_ID.get(req.params.id);
  if (!problem) return res.status(404).json({ error: "Problem not found" });
  const { status, bookmarked, notes } = req.body || {};
  if (status !== undefined && !STATUSES.includes(status)) return res.status(400).json({ error: "Status must be todo, attempted or solved" });
  if (bookmarked !== undefined && typeof bookmarked !== "boolean") return res.status(400).json({ error: "bookmarked must be true or false" });
  if (notes !== undefined && typeof notes !== "string") return res.status(400).json({ error: "notes must be text" });

  const all = { ...(req.user.dsa || {}) };
  const prev = all[problem.id] || { status: "todo", bookmarked: false, notes: "" };
  const next = {
    ...prev,
    ...(status !== undefined && { status }),
    ...(bookmarked !== undefined && { bookmarked }),
    ...(notes !== undefined && { notes: notes.slice(0, 2000) }),
    updatedAt: new Date(),
  };
  if (next.status === "solved" && prev.status !== "solved") {
    next.solvedAt = new Date();
    req.user.activities.push({ kind: "dsa", title: `Solved ${problem.title} (${problem.difficulty})`, score: 100 });
    req.user.markActive();
  }
  // Nothing worth keeping: drop the entry so the document stays small
  if (next.status === "todo" && !next.bookmarked && !next.notes) delete all[problem.id];
  else all[problem.id] = next;
  req.user.dsa = all;
  req.user.markModified("dsa");
  await req.user.save();
  res.json({ id: problem.id, progress: all[problem.id] || null });
});

export default router;
