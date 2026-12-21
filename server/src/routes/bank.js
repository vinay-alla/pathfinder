import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import BankProgress from "../models/BankProgress.js";
import { PROBLEMS, judge } from "../services/judge.js";

// Problem Bank progress. The browser runs the code for instant feedback; accepted JavaScript is
// run again here before it counts towards a score.
const router = Router();
router.use(requireAuth);

const LANGUAGES = ["javascript", "python"];
const POINTS = { Easy: 70, Medium: 85, Hard: 100 };
const MAX_CODE = 20_000;

router.get("/", async (req, res) => {
  const rows = await BankProgress.find({ user: req.user._id }).lean();
  res.json({ progress: Object.fromEntries(rows.map((r) => [r.problem, { code: r.code || {}, solvedAt: r.solvedAt || null, verified: !!r.verifiedAt }])) });
});

function read(req, res) {
  const { language, code } = req.body || {};
  const problem = Object.hasOwn(PROBLEMS, req.params.id) ? PROBLEMS[req.params.id] : null;
  if (!problem) res.status(404).json({ error: "Problem not found" });
  else if (!LANGUAGES.includes(language) || typeof code !== "string" || code.length > MAX_CODE) res.status(400).json({ error: "Send your code (up to 20,000 characters)" });
  else return { problem, language, code };
  return null;
}

const store = (req, set) =>
  BankProgress.findOneAndUpdate({ user: req.user._id, problem: req.params.id }, { $set: set }, { upsert: true, returnDocument: "before" });

// Keep the student's draft
router.put("/:id", async (req, res) => {
  const input = read(req, res);
  if (!input) return;
  await store(req, { [`code.${input.language}`]: input.code });
  res.json({ ok: true });
});

// Called after the code passed every test in the browser
router.post("/:id/solve", async (req, res) => {
  const input = read(req, res);
  if (!input) return;
  const { problem, language, code } = input;
  let verified = false;
  if (language === "javascript") {
    const verdict = await judge(req.params.id, code);
    if (verdict.busy) return res.status(503).json({ error: "Lots of people are submitting right now. Try again in a moment." });
    if (!verdict.accepted) return res.status(422).json({ error: `Our check didn't pass: ${verdict.error}` });
    verified = true;
  }
  const now = new Date();
  const before = await store(req, { [`code.${language}`]: code, solvedAt: now, ...(verified && { verifiedAt: now }) });
  // Each problem is recorded once, and again if a Python solution is later verified in JavaScript
  if (!before?.solvedAt || (verified && !before.verifiedAt))
    req.user.activities.push({
      kind: "coding",
      title: problem.title,
      score: verified ? POINTS[problem.difficulty] : undefined,
      detail: { problem: req.params.id, language, status: verified ? "correct" : "self-checked" },
    });
  req.user.markActive();
  await req.user.save();
  res.json({ solvedAt: now, verified: verified || !!before?.verifiedAt });
});

export default router;
