import crypto from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth } from "../middleware/auth.js";
import { streamable } from "../middleware/streamable.js";
import { GRADING, generateJSON } from "../services/llm/index.js";
import { demandFor, weightByDemand } from "../services/skillDemand.js";
import { resumeText } from "../services/ats.js";
import * as P from "../services/prompts.js";
import { QUIZ, QUIZ_SUBJECTS } from "../services/quizBank.js";
import Attempt from "../models/Attempt.js";
import Interview from "../models/Interview.js";
import Quiz from "../models/Quiz.js";

const router = Router();
router.use(requireAuth);

// Anything that isn't plain text counts as missing, so odd input can't crash a prompt
const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const clampInt = (v, min, max, def) => Math.min(max, Math.max(min, parseInt(v, 10) || def));

const clampScore = (n) => Math.min(100, Math.max(0, Math.round(Number(n) || 0)));

async function logActivity(user, entry) {
  user.activities.push(entry);
  user.markActive();
  await user.save();
}

// ---- Skill gap -------------------------------------------------------------
router.post("/skill-gap", async (req, res) => {
  const role = text(req.body?.role, 80) || req.user.targetRole || "Software Engineer";
  const company = typeof req.body?.company === "string" ? text(req.body.company, 80) : req.user.dreamCompany;
  const { prompt, fallback } = P.skillGap({ role, company, level: req.user.level, resumeText: text(req.body?.resumeText, 20000) || (req.user.resume ? resumeText(req.user.resume) : ""), interests: req.user.interests });
  const [result, demand] = await Promise.all([generateJSON(prompt, fallback), demandFor(role)]);
  result.missingSkills = weightByDemand(result.missingSkills, demand);

  req.user.targetRole = role;
  req.user.dreamCompany = company || "";
  req.user.skillGap = { ...result, role, company, createdAt: new Date() };
  await logActivity(req.user, { kind: "skillgap", title: `Skill gap: ${role}`, score: result._mock ? undefined : clampScore(result.readiness) });
  res.json(req.user.skillGap);
});

// ---- Roadmap ---------------------------------------------------------------
router.post("/roadmap", async (req, res) => {
  const role = text(req.body?.role, 80) || req.user.targetRole || "Full Stack Developer";
  const level = text(req.body?.level, 20) || req.user.level;
  const hours = Math.min(16, Math.max(0.5, Number(req.body?.hours) || req.user.studyHours));
  const demand = await demandFor(role);
  const wanted = demand.available && demand.role ? demand.skills.slice(0, 8).map((s) => `${s.skill} (${s.share}%)`) : [];
  const { prompt, fallback } = P.roadmap({ role, level, hours, wanted, gaps: req.user.skillGap?.role === role && !req.user.skillGap._mock ? req.user.skillGap.missingSkills : [], interests: req.user.interests });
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
    topic: text(req.body?.topic, 160) || "Arrays",
    language: text(req.body?.language, 40) || "JavaScript",
    difficulty: text(req.body?.difficulty, 40) || "Intermediate",
    count: clampInt(req.body?.count, 1, 10, 3),
  };
  const { prompt, fallback } = P.codingSet(opts);
  res.json(await generateJSON(prompt, fallback));
});

router.post("/practice/evaluate", streamable, async (req, res) => {
  const { problem } = req.body || {};
  const code = text(req.body?.code, 20000);
  const language = text(req.body?.language, 40) || "JavaScript";
  if (!problem || typeof problem !== "object" || !text(problem.title, 200) || !code) return res.status(400).json({ error: "Problem and code are required" });
  const { prompt, fallback } = P.evaluateCode({ problem, code, language });
  const result = await generateJSON(prompt, fallback, { ...req.ai("feedback", "improvements", "timeComplexity", "spaceComplexity"), ...GRADING });
  result.score = clampScore(result.score);
  const attempt = await Attempt.create({
    user: req.user._id,
    kind: "coding",
    title: text(problem.title, 200),
    score: result.score,
    mock: !!result._mock,
    data: { language, code, statement: text(problem.description || problem.statement, 3000), status: result.status, feedback: result.feedback, improvements: result.improvements, timeComplexity: result.timeComplexity, spaceComplexity: result.spaceComplexity },
  });
  // Sample feedback says nothing about the code, so it never counts as a score or a solved problem
  await logActivity(req.user, {
    kind: "coding",
    title: text(problem.title, 200),
    score: result._mock ? undefined : result.score,
    detail: { attempt: attempt._id, ...(result._mock ? { sample: true } : { status: result.status }) },
  });
  res.json(result);
});

// What the browser gets: no answers until a question has been answered
const publicQuiz = (quiz) => ({
  id: String(quiz._id),
  topic: quiz.topic,
  _mock: quiz.mock,
  questions: quiz.questions.map((q) => ({ subject: q.subject, question: q.question, code: q.code, options: q.options })),
});

async function finishQuiz(user, quiz) {
  const correct = quiz.questions.filter((q, i) => quiz.picks[i] === q.answerIndex).length;
  quiz.score = Math.round((correct / quiz.questions.length) * 100);
  quiz.finishedAt = new Date();
  // Only the first request to finish a quiz records it
  const first = await Quiz.updateOne({ _id: quiz._id, finishedAt: null }, { $set: { picks: quiz.picks, score: quiz.score, finishedAt: quiz.finishedAt } });
  if (first.modifiedCount)
    await logActivity(user, {
      kind: "mcq",
      title: `MCQ: ${quiz.topic}`,
      score: quiz.mock ? undefined : quiz.score,
      detail: { correct, total: quiz.questions.length, subjects: quiz.subjects, ...(quiz.mock && { sample: true }) },
    });
  return { score: quiz.score, correct, total: quiz.questions.length, counted: !quiz.mock };
}

async function findQuiz(req, res, id) {
  const quiz = mongoose.isValidObjectId(id) ? await Quiz.findOne({ _id: id, user: req.user._id }) : null;
  if (!quiz) res.status(404).json({ error: "This test has expired. Start a new one." });
  else if (quiz.finishedAt) res.status(409).json({ error: "This test is already finished" });
  else return quiz;
  return null;
}

router.post("/practice/mcq", async (req, res) => {
  const opts = {
    topic: text(req.body?.topic, 160) || "JavaScript fundamentals",
    language: text(req.body?.language, 40) || "JavaScript",
    difficulty: text(req.body?.difficulty, 40) || "Intermediate",
    count: clampInt(req.body?.count, 3, 20, 10),
  };
  const { prompt, fallback } = P.mcqSet(opts);
  const r = await generateJSON(prompt, fallback);
  const questions = (Array.isArray(r.questions) ? r.questions : [])
    .filter((q) => q?.question && Array.isArray(q.options) && q.options.length >= 2 && Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < q.options.length)
    .slice(0, opts.count);
  if (!questions.length) return res.status(502).json({ error: "We couldn't prepare a test just now. Please try again." });
  res.json(publicQuiz(await Quiz.create({ user: req.user._id, topic: opts.topic, questions, mock: !!r._mock })));
});

// Submit a whole test at once; unanswered questions are sent as null
router.post("/practice/mcq/submit", async (req, res) => {
  const { id, answers } = req.body || {};
  if (!Array.isArray(answers)) return res.status(400).json({ error: "Missing answers" });
  const quiz = await findQuiz(req, res, id);
  if (!quiz) return;
  quiz.picks = Object.fromEntries(quiz.questions.map((q, i) => [i, answers[i]]).filter(([, a]) => Number.isInteger(a)));
  const result = await finishQuiz(req.user, quiz);
  res.json({ ...result, results: quiz.questions.map((q, i) => ({ correct: quiz.picks[i] === q.answerIndex, answerIndex: q.answerIndex, explanation: q.explanation })) });
});

// ---- Topic quiz: our own question bank, with feedback after every answer ---------------
router.get("/practice/quiz/subjects", (req, res) => {
  const best = {};
  for (const a of req.user.activities)
    if (a.kind === "mcq" && Number.isFinite(a.score)) for (const s of a.detail?.subjects || []) best[s] = Math.max(best[s] ?? 0, a.score);
  res.json({ total: QUIZ.length, subjects: QUIZ_SUBJECTS.map((name) => ({ name, count: QUIZ.filter((q) => q.subject === name).length, best: best[name] ?? null })) });
});

router.post("/practice/quiz", async (req, res) => {
  const wanted = Array.isArray(req.body?.subjects) ? req.body.subjects : [];
  const subjects = QUIZ_SUBJECTS.filter((s) => wanted.includes(s));
  if (!subjects.length) return res.status(400).json({ error: "Pick at least one subject" });
  const pool = QUIZ.filter((q) => subjects.includes(q.subject));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const questions = pool.slice(0, clampInt(req.body.count, 5, 20, 10));
  res.json(publicQuiz(await Quiz.create({ user: req.user._id, topic: subjects.join(", "), subjects: [...new Set(questions.map((q) => q.subject))], questions })));
});

router.post("/practice/quiz/:id/answer", async (req, res) => {
  const { index, choice } = req.body || {};
  let quiz = await findQuiz(req, res, req.params.id);
  if (!quiz) return;
  const q = Number.isInteger(index) ? quiz.questions[index] : null;
  if (!q || !Number.isInteger(choice) || choice < 0 || choice >= q.options.length) return res.status(400).json({ error: "Pick one of the options" });
  // The first answer to a question is final
  quiz = await Quiz.findOneAndUpdate({ _id: quiz._id, [`picks.${index}`]: { $exists: false } }, { $set: { [`picks.${index}`]: choice } }, { returnDocument: "after" });
  if (!quiz) return res.status(409).json({ error: "You've already answered this question" });
  const result = Object.keys(quiz.picks).length === quiz.questions.length ? await finishQuiz(req.user, quiz) : null;
  res.json({ correct: choice === q.answerIndex, answerIndex: q.answerIndex, explanation: q.explanation, result });
});

// ---- Mock interview ----------------------------------------------------------
router.post("/interview/questions", async (req, res) => {
  const opts = {
    mode: text(req.body?.mode, 40) || "HR",
    difficulty: text(req.body?.difficulty, 40) || "Medium",
    count: clampInt(req.body?.count, 1, 10, 3),
    role: text(req.body?.role, 80) || req.user.targetRole || "Software Engineer",
    resumeText: text(req.body?.resumeText, 8000),
  };
  const { prompt, fallback } = P.interviewQuestions(opts);
  const r = await generateJSON(prompt, fallback);
  const turns = (Array.isArray(r.questions) ? r.questions : [])
    .filter((q) => text(q?.question, 600))
    .slice(0, opts.count)
    .map((q) => ({ question: text(q.question, 600), focus: text(q.focus, 400), primary: true }));
  if (!turns.length) return res.status(502).json({ error: "We couldn't prepare your interview just now. Please try again." });
  const interview = await Interview.create({ user: req.user._id, mode: opts.mode, difficulty: opts.difficulty, role: opts.role, turns, mock: !!r._mock });
  res.json({ id: String(interview._id), questions: turns.map(({ question, primary }) => ({ question, primary })), _mock: interview.mock });
});

// Past and unfinished interviews, newest first
router.get("/interviews", async (req, res) => {
  const list = await Interview.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30).select("mode difficulty role mock answered finishedAt score createdAt turns.question").lean();
  res.json({
    interviews: list.map(({ _id, turns, ...i }) => ({ id: String(_id), ...i, total: turns.length })),
  });
});

router.get("/interviews/:id", async (req, res) => {
  const i = mongoose.isValidObjectId(req.params.id) ? await Interview.findOne({ _id: req.params.id, user: req.user._id }).lean() : null;
  if (!i) return res.status(404).json({ error: "Interview not found" });
  res.json({ id: String(i._id), mode: i.mode, difficulty: i.difficulty, role: i.role, mock: i.mock, answered: i.answered, finishedAt: i.finishedAt || null, score: i.score ?? null, createdAt: i.createdAt, turns: i.turns });
});

router.delete("/interviews/:id", async (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) await Interview.deleteOne({ _id: req.params.id, user: req.user._id });
  res.json({ ok: true });
});

// Grades the next question. The server keeps the questions, answers and scores, so the final score
// can only come from answers that were actually graded.
router.post("/interview/evaluate", streamable, async (req, res) => {
  const { id, index } = req.body || {};
  const answer = text(req.body?.answer, 6000);
  if (!answer) return res.status(400).json({ error: "Write or speak an answer first" });
  const interview = mongoose.isValidObjectId(id) ? await Interview.findOne({ _id: id, user: req.user._id }) : null;
  if (!interview) return res.status(404).json({ error: "Interview not found. Start a new one." });
  const turn = interview.turns[index];
  if (!turn || index !== interview.answered) return res.status(409).json({ error: "This question was already answered" });

  const { prompt, fallback } = P.evaluateAnswer({ question: turn.question, answer, mode: interview.mode, role: interview.role });
  const r = await generateJSON(prompt, fallback, { ...req.ai(...(turn.primary ? ["followUp"] : [])), ...GRADING });
  const list = (v) => (Array.isArray(v) ? v : []).slice(0, 5).map((x) => text(x, 400)).filter(Boolean);
  const feedback = { strengths: list(r.strengths), improvements: list(r.improvements), modelAnswer: text(r.modelAnswer, 2000) };
  const score = Math.min(10, Math.max(0, Number(r.score) || 0));

  const turns = interview.toObject().turns;
  turns[index] = { ...turns[index], answer, score, feedback };
  // One follow-up at most, right after the primary question that prompted it
  const followUp = turn.primary ? text(r.followUp, 600) : "";
  if (followUp) turns.splice(index + 1, 0, { question: followUp, primary: false });
  const mock = interview.mock || !!r._mock;
  const done = index + 1 === turns.length;
  const total = done ? Math.round((turns.reduce((s, t) => s + t.score, 0) / turns.length) * 10) : undefined;

  // A double click or second tab finds the question already answered and changes nothing
  const saved = await Interview.updateOne(
    { _id: interview._id, answered: index },
    { $set: { turns, mock, answered: index + 1, ...(done && { finishedAt: new Date(), score: total }) } }
  );
  if (!saved.modifiedCount) return res.status(409).json({ error: "This question was already answered" });
  if (done)
    await logActivity(req.user, {
      kind: "interview",
      title: `${interview.mode} mock interview`,
      score: mock ? undefined : total,
      detail: { interview: interview._id, ...(mock && { sample: true }) },
    });
  res.json({ ...feedback, score, followUp, _mock: !!r._mock, done, ...(done && { total, counted: !mock }) });
});

export default router;
