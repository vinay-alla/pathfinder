import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { generateJSON } from "../services/llm/index.js";
import * as P from "../services/prompts.js";

const router = Router();
router.use(requireAuth);

const clampInt = (v, min, max, def) => Math.min(max, Math.max(min, parseInt(v, 10) || def));

async function logActivity(user, entry) {
  user.activities.push(entry);
  user.markActive();
  await user.save();
}

// ---- Skill gap -------------------------------------------------------------
router.post("/skill-gap", async (req, res) => {
  const role = req.body.role || req.user.targetRole || "Software Engineer";
  const company = req.body.company ?? req.user.dreamCompany;
  const { prompt, fallback } = P.skillGap({ role, company, level: req.user.level, resumeText: req.body.resumeText });
  const result = await generateJSON(prompt, fallback);

  req.user.targetRole = role;
  req.user.dreamCompany = company || "";
  req.user.skillGap = { ...result, role, company, createdAt: new Date() };
  await logActivity(req.user, { kind: "skillgap", title: `Skill gap: ${role}`, score: result.readiness });
  res.json(req.user.skillGap);
});

// ---- Roadmap ---------------------------------------------------------------
router.post("/roadmap", async (req, res) => {
  const role = req.body.role || req.user.targetRole || "Full Stack Developer";
  const level = req.body.level || req.user.level;
  const hours = Number(req.body.hours) || req.user.studyHours;
  const { prompt, fallback } = P.roadmap({ role, level, hours });
  const result = await generateJSON(prompt, fallback);

  // Carry over progress and cached lessons for topics that survive a regeneration
  const previous = new Map(
    (req.user.roadmap?.stages || []).flatMap((s) => s.topics.map((t) => [t.title.trim().toLowerCase(), t]))
  );
  const stages = (result.stages || []).map((s) => ({
    ...s,
    topics: (s.topics || []).map((t) => {
      const old = previous.get(String(t.title || "").trim().toLowerCase());
      return old ? { ...t, done: old.done, lesson: old.lesson, quizScore: old.quizScore, completedAt: old.completedAt, lastOpenedAt: old.lastOpenedAt } : t;
    }),
  }));

  Object.assign(req.user, { targetRole: role, level, studyHours: hours });
  req.user.roadmap = { stages, generatedAt: new Date() };
  await logActivity(req.user, { kind: "roadmap", title: `Roadmap: ${role}` });
  res.json({ roadmap: req.user.toPublic().roadmap, mock: !!result._mock });
});

router.patch("/roadmap/topic", async (req, res) => {
  const { stage, topic, done } = req.body;
  const t = req.user.roadmap?.stages?.[stage]?.topics?.[topic];
  if (!t) return res.status(404).json({ error: "Topic not found" });
  t.done = Boolean(done);
  t.completedAt = t.done ? new Date() : undefined;
  req.user.markModified("roadmap");
  req.user.markActive();
  await req.user.save();
  res.json({ roadmap: req.user.toPublic().roadmap });
});

// ---- Practice lab ------------------------------------------------------------
router.post("/practice/coding", async (req, res) => {
  const opts = {
    topic: req.body.topic || "Arrays",
    language: req.body.language || "JavaScript",
    difficulty: req.body.difficulty || "Intermediate",
    count: clampInt(req.body.count, 1, 10, 3),
  };
  const { prompt, fallback } = P.codingSet(opts);
  res.json(await generateJSON(prompt, fallback));
});

router.post("/practice/evaluate", async (req, res) => {
  const { problem, code, language = "JavaScript" } = req.body;
  if (!problem || !code) return res.status(400).json({ error: "Problem and code are required" });
  const { prompt, fallback } = P.evaluateCode({ problem, code, language });
  const result = await generateJSON(prompt, fallback);
  await logActivity(req.user, { kind: "coding", title: problem.title, score: result.score, detail: { status: result.status } });
  res.json(result);
});

router.post("/practice/mcq", async (req, res) => {
  const opts = {
    topic: req.body.topic || "JavaScript fundamentals",
    language: req.body.language || "JavaScript",
    difficulty: req.body.difficulty || "Intermediate",
    count: clampInt(req.body.count, 3, 20, 10),
  };
  const { prompt, fallback } = P.mcqSet(opts);
  res.json(await generateJSON(prompt, fallback));
});

router.post("/practice/mcq/submit", async (req, res) => {
  const { topic, correct, total } = req.body;
  const score = total ? Math.round((correct / total) * 100) : 0;
  await logActivity(req.user, { kind: "mcq", title: `MCQ: ${topic}`, score, detail: { correct, total } });
  res.json({ score });
});

// ---- Mock interview ----------------------------------------------------------
router.post("/interview/questions", async (req, res) => {
  const opts = {
    mode: req.body.mode || "HR",
    difficulty: req.body.difficulty || "Medium",
    count: clampInt(req.body.count, 1, 10, 3),
    role: req.body.role || req.user.targetRole || "Software Engineer",
    resumeText: req.body.resumeText,
  };
  const { prompt, fallback } = P.interviewQuestions(opts);
  res.json(await generateJSON(prompt, fallback));
});

router.post("/interview/evaluate", async (req, res) => {
  const { question, answer, mode = "HR", role = req.user.targetRole || "Software Engineer" } = req.body;
  if (!question || !answer?.trim()) return res.status(400).json({ error: "Question and answer are required" });
  const { prompt, fallback } = P.evaluateAnswer({ question, answer, mode, role });
  res.json(await generateJSON(prompt, fallback));
});

router.post("/interview/complete", async (req, res) => {
  const { mode, scores = [] } = req.body;
  const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
  await logActivity(req.user, { kind: "interview", title: `${mode} mock interview`, score: Math.round(avg * 10) });
  res.json({ score: Math.round(avg * 10) });
});

export default router;
