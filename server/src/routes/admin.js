import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRole } from "../middleware/auth.js";
import User from "../models/User.js";
import Project from "../models/Project.js";
import Pipeline from "../models/Pipeline.js";
import Job from "../models/Job.js";
import Mentorship from "../models/Mentorship.js";
import { deleteUserData } from "../services/accounts.js";
import { aiEnabled, llmStats, providerLabel } from "../services/llm/index.js";
import { addDays, dayOf } from "../services/day.js";
import { isDemo } from "../services/demo.js";
import { dataSources } from "../services/sources.js";
import { JOBS, runJob } from "../services/scheduler.js";
import { flushUsage, usageReport } from "../services/usage.js";
import { mailEnabled } from "../services/mailer.js";
import { disconnectUser, notifyUser } from "../realtime.js";

const router = Router();
router.use(requireAuth, requireRole("admin"));

const ROLES = ["student", "recruiter", "college", "mentor", "admin"];
const PAGE_SIZE = 20;
const day = (d) => d.toISOString().slice(0, 10);
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

router.get("/stats", async (_req, res) => {
  const since = new Date(Date.now() - 29 * 864e5);
  since.setUTCHours(0, 0, 0, 0);
  const weekAgo = addDays(dayOf(), -6);

  const [byRole, signups, active7, disabled, projects, completed, pipes, jobs] = await Promise.all([
    User.aggregate([{ $group: { _id: "$role", n: { $sum: 1 } } }]),
    User.aggregate([{ $match: { createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } }, n: { $sum: 1 } } }]),
    User.countDocuments({ activeDays: { $elemMatch: { $gte: weekAgo } } }),
    User.countDocuments({ disabled: true }),
    Project.countDocuments(),
    Project.countDocuments({ status: "completed" }),
    Pipeline.aggregate([{ $group: { _id: "$status", n: { $sum: 1 } } }]),
    Job.countDocuments(),
  ]);

  const perDay = Object.fromEntries(signups.map((s) => [s._id, s.n]));
  const series = Array.from({ length: 30 }, (_, i) => {
    const d = day(new Date(since.getTime() + i * 864e5));
    return { day: d, signups: perDay[d] || 0 };
  });
  const roles = Object.fromEntries(ROLES.map((r) => [r, 0]));
  for (const r of byRole) roles[r._id] = r.n;

  res.json({
    users: { total: Object.values(roles).reduce((a, b) => a + b, 0), roles, active7, disabled },
    signups: series,
    projects: { total: projects, completed },
    pipeline: Object.fromEntries(pipes.map((p) => [p._id, p.n])),
    jobs,
    services: { ai: aiEnabled(), aiProvider: providerLabel(), aiStats: llmStats(), email: mailEnabled(), database: mongoose.connection.readyState === 1 },
  });
});

// ---- Usage and data sources ------------------------------------------------------
router.get("/usage", async (req, res) => {
  await flushUsage(); // include the last few seconds
  const days = [7, 30, 90].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
  res.json(await usageReport({ days, demo: req.query.demo === "1" }));
});

router.get("/sources", async (_req, res) => res.json(await dataSources()));

router.post("/jobs/:name/run", async (req, res) => {
  if (!Object.hasOwn(JOBS, req.params.name)) return res.status(404).json({ error: "Unknown job" });
  const r = await runJob(req.params.name, { trigger: "admin" });
  if (r.busy) return res.status(409).json({ error: "It's already running. Check again in a minute." });
  // A failed run is a result to show, not a failed request
  res.json({ ok: r.ok, error: r.error || "", result: r.result ?? null, sources: await dataSources() });
});

router.get("/users", async (req, res) => {
  const { q = "", role = "", page = "1" } = req.query;
  const filter = {};
  if (ROLES.includes(role)) filter.role = role;
  if (typeof q === "string" && q.trim()) {
    const rx = new RegExp(escapeRegex(q.trim().slice(0, 80)), "i");
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const p = Math.max(1, parseInt(page, 10) || 1);
  const [total, users] = await Promise.all([
    User.countDocuments(filter),
    User.find(filter)
      .sort({ createdAt: -1 })
      .skip((p - 1) * PAGE_SIZE)
      .limit(PAGE_SIZE)
      .select("name email role disabled verified openToRecruiters company createdAt activeDays")
      .lean(),
  ]);
  res.json({
    page: p,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    total,
    users: users.map((u) => ({
      id: String(u._id),
      name: u.name,
      email: u.email,
      role: u.role,
      disabled: !!u.disabled,
      openToRecruiters: !!u.openToRecruiters,
      company: u.company || "",
      verified: !!u.verified,
      createdAt: u.createdAt,
      lastActive: u.activeDays?.at(-1) || null,
    })),
  });
});

async function findTarget(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "User not found" }), null;
  const u = await User.findById(req.params.id);
  if (!u) res.status(404).json({ error: "User not found" });
  return u;
}

const otherAdmins = (id) => User.countDocuments({ role: "admin", disabled: { $ne: true }, _id: { $ne: id } });

router.patch("/users/:id", async (req, res) => {
  const u = await findTarget(req, res);
  if (!u) return;
  const self = String(u._id) === String(req.user._id);
  const { role, disabled, verified } = req.body || {};
  // Verifying a college account doesn't change what that person can do, so it doesn't sign them out
  const signOut = role !== undefined || disabled !== undefined;

  if (role !== undefined) {
    if (!ROLES.includes(role)) return res.status(400).json({ error: "Unknown role" });
    if (self && role !== "admin") return res.status(400).json({ error: "You can't remove your own admin access" });
    if (u.role === "admin" && role !== "admin" && !(await otherAdmins(u._id))) return res.status(400).json({ error: "There must be at least one active admin" });
    u.role = role;
  }
  if (disabled !== undefined) {
    if (self) return res.status(400).json({ error: "You can't suspend your own account" });
    if (disabled && u.role === "admin" && !(await otherAdmins(u._id))) return res.status(400).json({ error: "There must be at least one active admin" });
    u.disabled = Boolean(disabled);
  }
  if (verified !== undefined) {
    if (u.role !== "college") return res.status(400).json({ error: "Only college accounts can be verified" });
    u.verified = Boolean(verified);
    u.verifiedAt = u.verified ? new Date() : undefined;
  }
  // Role or access changes take effect immediately: sign the user out everywhere
  if (signOut) u.tokenVersion = (u.tokenVersion || 0) + 1;
  await u.save();
  if (signOut) disconnectUser(u._id);
  else {
    notifyUser(u._id, "account");
    notifyUser(u._id, "notification");
  }
  res.json({ ok: true, role: u.role, disabled: !!u.disabled, verified: !!u.verified });
});

router.delete("/users/:id", async (req, res) => {
  const u = await findTarget(req, res);
  if (!u) return;
  if (String(u._id) === String(req.user._id)) return res.status(400).json({ error: "Delete your own account from Settings instead" });
  if (u.role === "admin" && !(await otherAdmins(u._id))) return res.status(400).json({ error: "There must be at least one active admin" });
  await deleteUserData(u);
  await u.deleteOne();
  disconnectUser(u._id);
  res.json({ ok: true });
});

// Assign a mentor to a student directly (active straight away, no invitation step)
router.post("/mentorships", async (req, res) => {
  const { studentId, mentorEmail } = req.body || {};
  const student = mongoose.isValidObjectId(studentId) ? await User.findOne({ _id: studentId, role: "student" }) : null;
  if (!student) return res.status(404).json({ error: "Student not found" });
  const mentor = typeof mentorEmail === "string" ? await User.findOne({ email: mentorEmail.trim().toLowerCase(), role: "mentor" }) : null;
  if (!mentor) return res.status(404).json({ error: "No mentor account uses that email" });
  if (isDemo(mentor) !== isDemo(student)) return res.status(400).json({ error: "Demo accounts can only be linked to other demo accounts" });
  const link = await Mentorship.findOneAndUpdate(
    { mentor: mentor._id, student: student._id },
    { $set: { status: "active", acceptedAt: new Date() }, $setOnInsert: { invitedBy: "admin" } },
    { upsert: true, returnDocument: "after" }
  );
  res.status(201).json({ ok: true, id: String(link._id), mentor: mentor.name, student: student.name });
});

export default router;
