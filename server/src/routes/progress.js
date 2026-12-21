import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRole } from "../middleware/auth.js";
import Activity from "../models/Activity.js";
import Attempt from "../models/Attempt.js";
import Project from "../models/Project.js";
import { addDays, dayOf, weekdayOf } from "../services/day.js";
import { buildPlan, pace, withProgress } from "../services/plan.js";

// Today's plan, the target date, and the student's history over time
const router = Router();
router.use(requireAuth, requireRole("student"));

const PAGE = 20;
const WEEKS = 12;
// The lines on the chart, and which activities feed them
export const TRACKS = { coding: ["coding"], quizzes: ["mcq", "lesson"], interviews: ["interview"], speaking: ["speech", "gd"], resume: ["resume"] };
const ORDER = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weekStart = (day) => addDays(day, -ORDER.indexOf(weekdayOf(day)));

// ---- Today's plan ---------------------------------------------------------------
router.get("/plan", async (req, res) => {
  const u = req.user;
  const day = dayOf();
  const projects = await Project.find({ user: u._id }).sort({ updatedAt: -1 }).lean();
  if (u.dailyPlan?.day !== day) {
    const p = projects.find((x) => x.status !== "completed" && x.milestones.some((m) => !m.done));
    const i = p ? p.milestones.findIndex((m) => !m.done) : -1;
    u.dailyPlan = buildPlan(u, { day, milestone: p && { id: `${p._id}:${i}`, project: p.title, title: p.milestones[i].title } });
    u.markModified("dailyPlan");
    await u.save();
  }
  const milestonesDone = projects.flatMap((p) => p.milestones.map((m, i) => (m.done ? `${p._id}:${i}` : null)).filter(Boolean));
  res.json({ ...withProgress(u.dailyPlan, u, { milestonesDone }), pace: pace(u, day) });
});

// Plan today again, for example after changing the study window
router.post("/plan/refresh", async (req, res) => {
  req.user.dailyPlan = undefined;
  await req.user.save();
  res.json({ ok: true });
});

router.put("/target", async (req, res) => {
  const { targetDate } = req.body || {};
  const today = dayOf();
  if (targetDate !== null) {
    const valid = typeof targetDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(targetDate) && !Number.isNaN(Date.parse(targetDate));
    if (!valid || targetDate <= today || targetDate > addDays(today, 366 * 4)) return res.status(400).json({ error: "Pick a date in the future" });
  }
  req.user.targetDate = targetDate || undefined;
  await req.user.save();
  res.json({ targetDate: req.user.targetDate || null, pace: pace(req.user) });
});

// ---- History --------------------------------------------------------------------
router.get("/", async (req, res) => {
  const acts = (req.user.activities || []).filter((a) => a.createdAt);
  const first = addDays(weekStart(dayOf()), -7 * (WEEKS - 1));
  const weeks = Array.from({ length: WEEKS }, (_, i) => ({ start: addDays(first, i * 7), sessions: 0, sums: {} }));
  const byStart = new Map(weeks.map((w) => [w.start, w]));
  for (const a of acts) {
    const w = byStart.get(weekStart(dayOf(a.createdAt)));
    if (!w) continue;
    w.sessions++;
    const track = Object.keys(TRACKS).find((t) => TRACKS[t].includes(a.kind));
    if (track && Number.isFinite(a.score)) (w.sums[track] ??= []).push(Math.min(100, Math.max(0, a.score)));
  }
  const mean = (list) => (list ? Math.round(list.reduce((x, y) => x + y, 0) / list.length) : null);
  res.json({
    weeks: weeks.map(({ sums, ...w }) => ({ ...w, ...Object.fromEntries(Object.keys(TRACKS).map((t) => [t, mean(sums[t])])) })),
    employability: (req.user.snapshots || []).map(({ day, score }) => ({ day, score })),
    activeDays: req.user.activeDays || [],
    total: acts.length + (await Activity.countDocuments({ user: req.user._id })),
  });
});

// Newest first: the recent entries on the user record, then the archived ones
router.get("/history", async (req, res) => {
  const kinds = Object.hasOwn(TRACKS, req.query.track) ? TRACKS[req.query.track] : null;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const recent = (req.user.activities || []).filter((a) => !kinds || kinds.includes(a.kind)).reverse();
  const archiveFilter = { user: req.user._id, ...(kinds && { kind: { $in: kinds } }) };
  const archived = await Activity.countDocuments(archiveFilter);
  const total = recent.length + archived;
  const start = (page - 1) * PAGE;
  let items = recent.slice(start, start + PAGE);
  if (items.length < PAGE && start + items.length >= recent.length) {
    const skip = Math.max(0, start - recent.length);
    const more = await Activity.find(archiveFilter).sort({ createdAt: -1 }).skip(skip).limit(PAGE - items.length).lean();
    items = [...items, ...more.map((a) => ({ ...a, _id: a.activityId || a._id }))];
  }
  res.json({
    page,
    pages: Math.max(1, Math.ceil(total / PAGE)),
    total,
    items: items.map((a) => ({
      id: String(a._id),
      kind: a.kind,
      title: a.title,
      score: a.score ?? null,
      sample: !!a.detail?.sample,
      at: a.createdAt,
      attempt: a.detail?.attempt ? String(a.detail.attempt) : null,
      interview: a.detail?.interview ? String(a.detail.interview) : null,
    })),
  });
});

router.get("/attempts/:id", async (req, res) => {
  const a = mongoose.isValidObjectId(req.params.id) ? await Attempt.findOne({ _id: req.params.id, user: req.user._id }).lean() : null;
  if (!a) return res.status(404).json({ error: "That session isn't available any more" });
  res.json({ kind: a.kind, title: a.title, score: a.score ?? null, mock: a.mock, at: a.createdAt, data: a.data });
});

export default router;
