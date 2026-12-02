import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { generateJSON } from "../services/llm/index.js";
import * as P from "../services/prompts.js";

// Learn Module: every roadmap stage is a module and every topic is a lesson,
// so lesson completion and roadmap progress are the same data.
const router = Router();
router.use(requireAuth);

const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");

function moduleStatus(lessons) {
  const done = lessons.filter((l) => l.done).length;
  return done === 0 ? (lessons.some((l) => l.opened) ? "in_progress" : "not_started") : done === lessons.length ? "completed" : "in_progress";
}

function summarize(user) {
  const stages = user.roadmap?.stages || [];
  const perDay = Math.max(0.5, user.studyHours || 2);
  const modules = stages.map((s, i) => {
    const lessons = s.topics.map((t, j) => ({
      index: j,
      title: t.title,
      done: !!t.done,
      opened: !!t.lastOpenedAt,
      quizScore: t.quizScore ?? null,
      lastOpenedAt: t.lastOpenedAt || null,
    }));
    const done = lessons.filter((l) => l.done).length;
    return {
      index: i,
      title: s.title,
      description: s.description,
      level: s.level,
      hours: s.hours,
      weeks: Math.max(1, Math.round((s.hours || 10) / (perDay * 7))),
      lessons,
      done,
      progress: lessons.length ? Math.round((done / lessons.length) * 100) : 0,
      status: moduleStatus(lessons),
    };
  });

  // "Continue": the most recently opened unfinished lesson, else the first unfinished one
  const all = modules.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m.index, moduleTitle: m.title })));
  const open = all.filter((l) => !l.done);
  const recent = open.filter((l) => l.lastOpenedAt).sort((a, b) => new Date(b.lastOpenedAt) - new Date(a.lastOpenedAt))[0];
  const next = recent || open[0] || null;
  const quizzes = all.filter((l) => l.quizScore !== null);

  return {
    modules,
    continue: next && { module: next.module, lesson: next.index, title: next.title, moduleTitle: next.moduleTitle },
    stats: {
      modulesCompleted: modules.filter((m) => m.status === "completed").length,
      modules: modules.length,
      lessonsDone: all.filter((l) => l.done).length,
      lessons: all.length,
      avgQuiz: quizzes.length ? Math.round(quizzes.reduce((s, l) => s + l.quizScore, 0) / quizzes.length) : null,
    },
  };
}

function cleanLesson(r) {
  return {
    overview: str(r.overview, 800),
    minutes: Math.max(5, Math.min(180, Number(r.minutes) || 30)),
    sections: (r.sections || []).slice(0, 6).map((s) => ({ heading: str(s.heading, 120), body: str(s.body, 3000) })).filter((s) => s.body),
    keyPoints: (r.keyPoints || []).slice(0, 8).map((k) => str(k, 300)),
    codeExample: r.codeExample?.code ? { language: str(r.codeExample.language, 30), code: str(r.codeExample.code, 4000), explanation: str(r.codeExample.explanation, 500) } : null,
    commonMistakes: (r.commonMistakes || []).slice(0, 4).map((k) => str(k, 300)),
    practice: str(r.practice, 600),
    quiz: (r.quiz || [])
      .filter((q) => Array.isArray(q.options) && q.options.length >= 2 && Number.isInteger(q.answerIndex) && q.answerIndex < q.options.length)
      .slice(0, 5)
      .map((q) => ({ question: str(q.question, 400), options: q.options.slice(0, 5).map((o) => str(o, 200)), answerIndex: q.answerIndex, explanation: str(q.explanation, 500) })),
    mock: !!r._mock,
  };
}

function getTopic(req, res) {
  const si = Number(req.params.stage);
  const ti = Number(req.params.topic);
  const stage = req.user.roadmap?.stages?.[si];
  const topic = stage?.topics?.[ti];
  if (!topic) {
    res.status(404).json({ error: "Lesson not found. Your roadmap may have been regenerated." });
    return {};
  }
  return { si, ti, stage, topic };
}

router.get("/", (req, res) => res.json(summarize(req.user)));

router.get("/:stage/:topic", async (req, res) => {
  const { si, ti, stage, topic } = getTopic(req, res);
  if (!topic) return;

  // Generate once, then serve from cache. ?refresh=1 regenerates sample lessons after adding an AI key.
  if (!topic.lesson || (req.query.refresh && topic.lesson.mock)) {
    const { prompt, fallback } = P.lesson({ topic: topic.title, stage: stage.title, role: req.user.targetRole || "Software Engineer", level: req.user.level });
    topic.lesson = cleanLesson(await generateJSON(prompt, fallback));
  }
  topic.lastOpenedAt = new Date();
  req.user.markModified("roadmap");
  req.user.markActive();
  await req.user.save();

  const stages = req.user.roadmap.stages;
  const flat = stages.flatMap((s, a) => s.topics.map((t, b) => ({ module: a, lesson: b, title: t.title })));
  const pos = flat.findIndex((x) => x.module === si && x.lesson === ti);

  // Answers stay on the server until the quiz is submitted
  const { quiz, ...rest } = topic.lesson;
  res.json({
    module: { index: si, title: stage.title, lessons: stage.topics.map((t, j) => ({ index: j, title: t.title, done: !!t.done })) },
    lesson: {
      ...rest,
      index: ti,
      title: topic.title,
      done: !!topic.done,
      quizScore: topic.quizScore ?? null,
      resources: topic.resources || [],
      quiz: (quiz || []).map(({ question, options }) => ({ question, options })),
    },
    prev: flat[pos - 1] || null,
    next: flat[pos + 1] || null,
  });
});

router.post("/:stage/:topic/quiz", async (req, res) => {
  const { topic } = getTopic(req, res);
  if (!topic) return;
  const quiz = topic.lesson?.quiz || [];
  if (!quiz.length) return res.status(400).json({ error: "This lesson has no quiz" });
  const answers = Array.isArray(req.body.answers) ? req.body.answers : [];
  if (answers.length !== quiz.length || answers.some((a) => !Number.isInteger(a))) return res.status(400).json({ error: "Answer every question first" });

  const results = quiz.map((q, i) => ({ correct: answers[i] === q.answerIndex, answerIndex: q.answerIndex, explanation: q.explanation }));
  const correct = results.filter((r) => r.correct).length;
  const score = Math.round((correct / quiz.length) * 100);
  const passed = score >= 60;

  topic.quizScore = Math.max(topic.quizScore ?? 0, score);
  if (passed && !topic.done) {
    topic.done = true;
    topic.completedAt = new Date();
  }
  req.user.markModified("roadmap");
  req.user.activities.push({ kind: "lesson", title: `Quiz: ${topic.title}`, score });
  req.user.markActive();
  await req.user.save();
  res.json({ score, correct, total: quiz.length, passed, results, done: !!topic.done });
});

router.post("/:stage/:topic/complete", async (req, res) => {
  const { topic } = getTopic(req, res);
  if (!topic) return;
  topic.done = req.body.done !== false;
  topic.completedAt = topic.done ? new Date() : undefined;
  req.user.markModified("roadmap");
  req.user.markActive();
  await req.user.save();
  res.json({ done: topic.done });
});

export default router;
