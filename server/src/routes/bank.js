import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import BankProgress from "../models/BankProgress.js";
import User from "../models/User.js";
import { PROBLEMS, judge, judgePython, pythonOn } from "../services/judge.js";
import { logError } from "../services/log.js";
import { notifyUser } from "../realtime.js";

// Problem Bank progress. The browser runs the code for instant feedback; accepted code is run
// again here before it counts towards a score.
const router = Router();
router.use(requireAuth);

const LANGUAGES = ["javascript", "python"];
const POINTS = { Easy: 70, Medium: 85, Hard: 100 };
const MAX_CODE = 20_000;

const CHECK_LOST = 5 * 60_000; // the server restarted while checking
function currentCheck({ check }) {
  if (!check?.status) return null;
  if (check.status === "checking" && Date.now() - check.at > CHECK_LOST) return { status: "failed", error: "The check didn't finish. Submit again." };
  return { status: check.status, error: check.error || "" };
}

router.get("/", async (req, res) => {
  const rows = await BankProgress.find({ user: req.user._id }).lean();
  res.json({ progress: Object.fromEntries(rows.map((r) => [r.problem, { code: r.code || {}, solvedAt: r.solvedAt || null, verified: !!r.verifiedAt, check: currentCheck(r) }])) });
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

const entry = (id, language, verified) => ({
  kind: "coding",
  title: PROBLEMS[id].title,
  score: verified ? POINTS[PROBLEMS[id].difficulty] : undefined,
  detail: { problem: id, language, status: verified ? "correct" : "self-checked" },
});

// Called after the code passed every test in the browser
router.post("/:id/solve", async (req, res) => {
  const input = read(req, res);
  if (!input) return;
  const { language, code } = input;
  const { id } = req.params;
  const now = new Date();
  const checkLater = language === "python" && pythonOn();
  if (language === "javascript") {
    const verdict = await judge(id, code);
    if (verdict.busy) return res.status(503).json({ error: "Lots of people are submitting right now. Try again in a moment." });
    if (!verdict.accepted) return res.status(422).json({ error: `Our check didn't pass: ${verdict.error}` });
  }
  const verified = language === "javascript";
  const before = await store(req, { [`code.${language}`]: code, solvedAt: now, ...(verified && { verifiedAt: now }), ...(checkLater && { check: { status: "checking", at: now } }) });
  // Each problem is scored once. A solve we can't check is noted once too, without a score.
  if (verified ? !before?.verifiedAt : !before?.solvedAt && !checkLater) req.user.activities.push(entry(id, language, verified));
  req.user.markActive();
  await req.user.save();
  res.json({ solvedAt: now, verified: verified || !!before?.verifiedAt, checking: checkLater });
  if (checkLater) checkPython(req.user._id, id, code, now).catch((e) => logError(e, "Python check failed"));
});

async function checkPython(user, problem, code, startedAt) {
  const verdict = await judgePython(problem, code);
  const mine = { user, problem, "check.at": startedAt }; // a newer submission has its own check
  if (verdict.accepted) {
    const before = await BankProgress.findOneAndUpdate(mine, { $set: { "check.status": "passed", verifiedAt: new Date() } }, { returnDocument: "before" });
    if (before && !before.verifiedAt) {
      const u = await User.findById(user);
      u?.activities.push(entry(problem, "python", true));
      await u?.save();
    }
  } else {
    // Busy or broken on our side isn't the student's mistake: it stays solved, just not scored
    const error = verdict.busy || verdict.failed ? "We couldn't check it just now. Submit again later to have it count." : `Our check didn't pass: ${verdict.error}`;
    const wrong = !verdict.busy && !verdict.failed;
    const before = await BankProgress.findOneAndUpdate(mine, { $set: { "check.status": "failed", "check.error": error } }, { returnDocument: "before" });
    if (wrong && before && !before.verifiedAt) await BankProgress.updateOne(mine, { $unset: { solvedAt: 1 } });
  }
  notifyUser(user, "bank");
}

export default router;
