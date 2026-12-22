import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRole } from "../middleware/auth.js";
import User from "../models/User.js";
import Project from "../models/Project.js";
import Mentorship from "../models/Mentorship.js";
import Goal from "../models/Goal.js";
import Feedback, { FEEDBACK_TARGETS } from "../models/Feedback.js";
import { isDemo, sameWorld } from "../services/demo.js";
import { candidateSummary, riskFlags, roadmapStages } from "../services/metrics.js";
import { notifyUser } from "../realtime.js";

// Mentor portal. A mentor sees a student only while an active mentorship exists
// (the student invited them and they accepted, or an admin assigned them).
const router = Router();
router.use(requireAuth, requireRole("mentor"));

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
// undefined = invalid, null = no due date
const parseDue = (v) => {
  if (v === null || v === "") return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? undefined : d;
};

function menteeCard(u, goals) {
  const c = candidateSummary(u);
  const mine = goals.filter((g) => String(g.student) === c.id);
  const now = new Date();
  return {
    id: c.id,
    name: c.name,
    email: c.email,
    targetRole: c.targetRole,
    metrics: c.metrics,
    employability: c.employability,
    lastActive: c.lastActive,
    risks: riskFlags(c),
    goals: {
      open: mine.filter((g) => !g.done).length,
      done: mine.filter((g) => g.done).length,
      overdue: mine.filter((g) => !g.done && g.dueAt && g.dueAt < now).length,
    },
  };
}

router.get("/mentees", async (req, res) => {
  const links = (await Mentorship.find({ mentor: req.user._id }).populate("student", "name email targetRole")).filter((l) => l.student && isDemo(l.student) === isDemo(req.user));
  const activeIds = links.filter((l) => l.status === "active" && l.student).map((l) => l.student._id);
  const [students, goals] = await Promise.all([
    User.find({ _id: { $in: activeIds }, role: "student" }).select("-passwordHash"),
    Goal.find({ mentor: req.user._id, student: { $in: activeIds } }),
  ]);
  const nameOf = new Map(students.map((s) => [String(s._id), s.name]));
  res.json({
    mentees: students.map((u) => menteeCard(u, goals)).sort((a, b) => a.name.localeCompare(b.name)),
    invitations: links
      .filter((l) => l.status === "pending" && l.student)
      .map((l) => ({ id: String(l._id), student: { name: l.student.name, email: l.student.email, targetRole: l.student.targetRole || "" }, at: l.createdAt })),
    upcoming: goals
      .filter((g) => !g.done && g.dueAt)
      .sort((a, b) => a.dueAt - b.dueAt)
      .slice(0, 6)
      .map((g) => ({ id: String(g._id), title: g.title, dueAt: g.dueAt, student: String(g.student), studentName: nameOf.get(String(g.student)) || "" })),
  });
});

router.post("/invitations/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Invitation not found" });
  const link = await Mentorship.findOne({ _id: req.params.id, mentor: req.user._id, status: "pending" });
  if (!link) return res.status(404).json({ error: "Invitation not found" });
  if (req.body?.accept === true) {
    link.status = "active";
    link.acceptedAt = new Date();
    await link.save();
  } else {
    await link.deleteOne();
  }
  notifyUser(link.student, "mentoring");
  res.json({ ok: true });
});

// Every mentee route goes through this: no active mentorship, no data
async function loadMentee(req, res) {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id) || !(await Mentorship.exists({ mentor: req.user._id, student: id, status: "active" }))) {
    res.status(404).json({ error: "Mentee not found" });
    return null;
  }
  const u = await User.findOne({ _id: id, role: "student", ...sameWorld(req.user) }).select("-passwordHash");
  if (!u) res.status(404).json({ error: "Mentee not found" });
  return u;
}

router.get("/mentees/:id", async (req, res) => {
  const u = await loadMentee(req, res);
  if (!u) return;
  const c = candidateSummary(u);
  const [projects, goals, feedback] = await Promise.all([
    Project.find({ user: u._id }).sort({ updatedAt: -1 }).select("title status difficulty skills milestones repoUrl demoUrl updatedAt"),
    Goal.find({ student: u._id, mentor: req.user._id }).sort({ done: 1, dueAt: 1, createdAt: -1 }),
    Feedback.find({ student: u._id, mentor: req.user._id }).sort({ createdAt: -1 }),
  ]);
  const acts = u.activities || [];
  res.json({
    mentee: {
      id: c.id,
      name: c.name,
      email: c.email,
      targetRole: c.targetRole,
      level: c.level,
      metrics: c.metrics,
      employability: c.employability,
      lastActive: c.lastActive,
      skills: c.skills,
      risks: riskFlags(c),
      roadmap: roadmapStages(u),
      resume: u.resume || null,
      ats: u.resumeAts ? { score: u.resumeAts.score, breakdown: u.resumeAts.breakdown, role: u.resumeAts.role } : null,
      projects: projects.map((p) => ({
        id: String(p._id),
        title: p.title,
        status: p.status,
        difficulty: p.difficulty,
        skills: p.skills,
        milestonesDone: p.milestones.filter((m) => m.done).length,
        milestonesTotal: p.milestones.length,
        repoUrl: p.repoUrl,
        demoUrl: p.demoUrl,
        updatedAt: p.updatedAt,
      })),
      // Speaking practice: solo speeches, group discussions and mock interviews
      speech: acts
        .filter((a) => ["speech", "gd", "interview"].includes(a.kind))
        .slice(-12)
        .reverse()
        .map((a) => ({ id: String(a._id), kind: a.kind, title: a.title, score: a.score, at: a.createdAt, wpm: a.detail?.wpm ?? null })),
      recent: acts.slice(-10).reverse().map((a) => ({ kind: a.kind, title: a.title, score: a.score, at: a.createdAt })),
    },
    goals,
    feedback,
  });
});

router.post("/mentees/:id/feedback", async (req, res) => {
  const u = await loadMentee(req, res);
  if (!u) return;
  const body = str(req.body?.body, 4000);
  if (!body) return res.status(400).json({ error: "Write some feedback first" });
  const target = FEEDBACK_TARGETS.includes(req.body?.target) ? req.body.target : "general";
  const feedback = await Feedback.create({
    mentor: req.user._id,
    student: u._id,
    target,
    refId: ["project", "speech"].includes(target) ? str(req.body?.refId, 40) : "",
    refTitle: target === "general" ? "" : str(req.body?.refTitle, 120),
    body,
  });
  notifyUser(u._id, "notification");
  notifyUser(u._id, "mentoring");
  res.status(201).json({ feedback });
});

router.delete("/feedback/:id", async (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) await Feedback.deleteOne({ _id: req.params.id, mentor: req.user._id });
  res.json({ ok: true });
});

router.post("/mentees/:id/goals", async (req, res) => {
  const u = await loadMentee(req, res);
  if (!u) return;
  const title = str(req.body?.title, 120);
  if (!title) return res.status(400).json({ error: "Give the goal a title" });
  const dueAt = parseDue(req.body?.dueAt ?? null);
  if (dueAt === undefined) return res.status(400).json({ error: "Pick a valid due date" });
  const goal = await Goal.create({ mentor: req.user._id, student: u._id, title, detail: str(req.body?.detail, 1000), dueAt });
  notifyUser(u._id, "notification");
  notifyUser(u._id, "mentoring");
  res.status(201).json({ goal });
});

router.patch("/goals/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Goal not found" });
  const goal = await Goal.findOne({ _id: req.params.id, mentor: req.user._id });
  if (!goal) return res.status(404).json({ error: "Goal not found" });
  const { title, detail, dueAt, done } = req.body || {};
  if (title !== undefined) {
    if (!str(title, 120)) return res.status(400).json({ error: "Give the goal a title" });
    goal.title = str(title, 120);
  }
  if (detail !== undefined) goal.detail = str(detail, 1000);
  if (dueAt !== undefined) {
    const d = parseDue(dueAt);
    if (d === undefined) return res.status(400).json({ error: "Pick a valid due date" });
    goal.dueAt = d;
  }
  if (typeof done === "boolean") {
    goal.done = done;
    goal.doneAt = done ? new Date() : undefined;
  }
  await goal.save();
  res.json({ goal });
});

router.delete("/goals/:id", async (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) await Goal.deleteOne({ _id: req.params.id, mentor: req.user._id });
  res.json({ ok: true });
});

// End the mentorship. Goals and feedback already given stay with the student.
router.delete("/mentees/:id", async (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) await Mentorship.deleteOne({ mentor: req.user._id, student: req.params.id });
  res.json({ ok: true });
});

export default router;
