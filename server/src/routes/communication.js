import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { streamable } from "../middleware/streamable.js";
import { GRADING, generateJSON } from "../services/llm/index.js";
import { dayOf } from "../services/day.js";
import Attempt from "../models/Attempt.js";
import * as C from "../services/communication.js";

const router = Router();
router.use(requireAuth);

const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const clamp = (n) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

async function log(user, entry) {
  user.activities.push(entry);
  user.markActive();
  await user.save();
}

// ---- 2-minute speech -----------------------------------------------------------
router.post("/topic", async (req, res) => {
  const { prompt, fallback } = C.topicPrompt(str(req.body.category, 60));
  const r = await generateJSON(prompt, fallback);
  res.json({ category: str(r.category, 60), topic: str(r.topic, 300), hints: (r.hints || []).slice(0, 3).map((h) => str(h, 200)), mock: !!r._mock });
});

router.post("/speech/analyze", async (req, res) => {
  const topic = str(req.body.topic, 300);
  const transcript = str(req.body.transcript, 8000).trim();
  const durationSec = Math.min(600, Math.max(0, Number(req.body.durationSec) || 0));
  if (transcript.split(/\s+/).length < 5) return res.status(400).json({ error: "Speak or type at least a few sentences first" });

  const m = C.speechMetrics(transcript, durationSec);
  const { prompt, fallback } = C.speechFeedback({ topic, transcript, m });
  const ai = await generateJSON(prompt, fallback, GRADING);

  const scores = { ...m.scores };
  if (typeof ai.clarity === "number" && !ai._mock) scores.clarity = clamp(ai.clarity);
  const overall = C.overallScore(scores);
  const result = {
    topic,
    overall,
    scores,
    wpm: m.wpm,
    words: m.words,
    fillers: m.fillers,
    fillerCount: m.fillerCount,
    relevance: typeof ai.relevance === "number" ? clamp(ai.relevance) : null,
    strengths: (ai.strengths || []).slice(0, 3),
    weaknesses: (ai.weaknesses || []).slice(0, 3),
    suggestions: (ai.suggestions || []).slice(0, 4),
    mock: !!ai._mock,
  };
  const attempt = await Attempt.create({ user: req.user._id, kind: "speech", title: topic || "Speech practice", score: overall, mock: result.mock, data: { transcript, durationSec, ...result } });
  await log(req.user, { kind: "speech", title: topic || "Speech practice", score: overall, detail: { attempt: attempt._id, scores, wpm: m.wpm, words: m.words } });
  res.json(result);
});

// ---- Group discussion -------------------------------------------------------------
const personaById = Object.fromEntries(C.PERSONAS.map((p) => [p.id, p]));

// Turn AI output into transcript messages, dropping anything not from a known persona
function toMessages(list) {
  return (list || [])
    .filter((m) => personaById[m.persona] && m.text)
    .slice(0, 3)
    .map((m) => ({ role: "ai", persona: m.persona, name: personaById[m.persona].name, text: str(m.text, 600) }));
}

function cleanTranscript(messages) {
  return (Array.isArray(messages) ? messages : []).slice(-60).map((m) => ({
    role: m.role === "user" ? "user" : "ai",
    persona: m.role === "user" ? undefined : personaById[m.persona] ? m.persona : undefined,
    name: str(m.name, 60),
    text: str(m.text, 1000),
  }));
}

router.get("/gd/personas", (_req, res) => res.json({ personas: C.PERSONAS.map(({ stance, ...p }) => ({ ...p, focus: stance })), topics: C.GD_TOPICS }));

router.post("/gd/start", streamable, async (req, res) => {
  const topic = str(req.body.topic, 300).trim() || C.GD_TOPICS[Math.floor(Math.random() * C.GD_TOPICS.length)];
  const { prompt, fallback } = C.gdOpening(topic);
  const r = await generateJSON(prompt, fallback, req.ai("messages"));
  let messages = toMessages(r.messages);
  if (!messages.length) messages = toMessages(fallback().messages);
  res.json({ topic, messages, mock: !!r._mock });
});

router.post("/gd/turn", streamable, async (req, res) => {
  const topic = str(req.body.topic, 300);
  const messages = cleanTranscript(req.body.messages);
  if (!messages.some((m) => m.role === "user")) return res.status(400).json({ error: "Share your point first" });
  const { prompt, fallback } = C.gdTurn({ topic, messages, userName: req.user.name.split(" ")[0] });
  const r = await generateJSON(prompt, fallback, req.ai("messages"));
  let replies = toMessages(r.messages);
  if (!replies.length) replies = toMessages(fallback().messages);
  res.json({ messages: replies, mock: !!r._mock });
});

router.post("/gd/evaluate", async (req, res) => {
  const topic = str(req.body.topic, 300);
  const messages = cleanTranscript(req.body.messages);
  if (!messages.some((m) => m.role === "user")) return res.status(400).json({ error: "You haven't contributed to the discussion yet" });
  const { prompt, fallback } = C.gdEvaluate({ topic, messages, userName: req.user.name.split(" ")[0] });
  const r = await generateJSON(prompt, fallback, GRADING);
  const s = r.scores || {};
  const scores = Object.fromEntries(["participation", "relevance", "argumentQuality", "engagement", "communication"].map((k) => [k, clamp(s[k])]));
  const overall = C.overallScore(scores);
  const feedback = { overall, scores, strengths: (r.strengths || []).slice(0, 3), improvements: (r.improvements || []).slice(0, 3), bestPoint: str(r.bestPoint, 400), mock: !!r._mock };
  const attempt = await Attempt.create({ user: req.user._id, kind: "gd", title: topic, score: overall, mock: feedback.mock, data: { messages, ...feedback } });
  await log(req.user, { kind: "gd", title: topic, score: r._mock ? undefined : overall, detail: { attempt: attempt._id, scores, turns: messages.filter((m) => m.role === "user").length, ...(r._mock && { sample: true }) } });
  res.json(feedback);
});

// ---- Language Studio progress ---------------------------------------------------------
const LANG_ID = /^[a-z]{2,3}(-[a-z]{2,4})?$/;
const studio = (u) => ({ last: u.languageStudio?.last || "", scores: u.languageStudio?.scores || {} });

router.get("/languages", (req, res) => res.json(studio(req.user)));

// Keeps the best score per phrase; also remembers the language last opened
router.put("/languages/:lang", async (req, res) => {
  const { lang } = req.params;
  if (!LANG_ID.test(lang)) return res.status(400).json({ error: "Unknown language" });
  const s = studio(req.user);
  const { index, score } = req.body || {};
  if (index !== undefined) {
    if (!Number.isInteger(index) || index < 0 || index > 199 || typeof score !== "number") return res.status(400).json({ error: "Send a phrase number and a score" });
    if (!s.scores[lang] && Object.keys(s.scores).length >= 30) return res.status(400).json({ error: "Too many languages" });
    const mine = (s.scores[lang] ||= {});
    mine[index] = Math.max(mine[index] || 0, clamp(score));
  }
  s.last = lang;
  req.user.languageStudio = s;
  req.user.markModified("languageStudio");
  await req.user.save();
  res.json(s);
});

// ---- Daily vocabulary ----------------------------------------------------------------
router.get("/vocab/daily", async (req, res) => {
  const today = dayOf();
  if (req.user.vocabDaily?.date !== today) {
    const { prompt, fallback } = C.vocabDailyPrompt(req.user.level, req.user.targetRole || "Software Engineer");
    const r = await generateJSON(prompt, fallback);
    const words = (r.words || [])
      .filter((w) => w.word && w.meaning)
      .slice(0, 5)
      .map((w) => ({
        word: str(w.word, 40),
        partOfSpeech: str(w.partOfSpeech, 20),
        meaning: str(w.meaning, 200),
        example: str(w.example, 300),
        synonyms: (w.synonyms || []).slice(0, 4).map((s) => str(s, 30)),
      }));
    req.user.vocabDaily = { date: today, words: words.length >= 4 ? words : C.dailyFromBank(), mock: !!r._mock };
    req.user.markModified("vocabDaily");
    await req.user.save();
  }
  res.json(req.user.vocabDaily);
});

router.post("/vocab/check", async (req, res) => {
  const word = str(req.body.word, 40);
  const sentence = str(req.body.sentence, 400).trim();
  if (!word || !sentence) return res.status(400).json({ error: "Write a sentence using the word" });
  const { prompt, fallback } = C.vocabCheck({ word, meaning: str(req.body.meaning, 200), sentence });
  const r = await generateJSON(prompt, fallback, GRADING);
  res.json({ correct: !!r.correct, feedback: str(r.feedback, 300), improved: str(r.improved, 400) });
});

router.post("/vocab/quiz", async (req, res) => {
  const total = Math.max(1, Math.min(20, Number(req.body.total) || 5));
  const correct = Math.max(0, Math.min(total, Number(req.body.correct) || 0));
  const score = Math.round((correct / total) * 100);
  await log(req.user, { kind: "vocab", title: "Daily vocabulary quiz", score, detail: { correct, total } });
  res.json({ score });
});

// ---- Progress -------------------------------------------------------------------------------
router.get("/progress", (req, res) => {
  const acts = (req.user.activities || []).filter((a) => ["speech", "gd", "vocab"].includes(a.kind));
  const pick = (k) => acts.filter((a) => a.kind === k).map((a) => ({ id: a._id, title: a.title, score: a.score, detail: a.detail, at: a.createdAt }));
  const speech = pick("speech");
  const gd = pick("gd");
  const vocab = pick("vocab");
  const recent = [...speech.slice(-5), ...gd.slice(-3)].filter((a) => Number.isFinite(a.score));
  const overall = recent.length ? Math.round(recent.reduce((s, a) => s + a.score, 0) / recent.length) : 0;
  res.json({ overall, speech, gd, vocab, totalSessions: acts.length });
});

export default router;
