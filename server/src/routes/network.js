import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRole } from "../middleware/auth.js";
import User from "../models/User.js";
import Mentorship from "../models/Mentorship.js";
import Goal from "../models/Goal.js";
import Feedback from "../models/Feedback.js";
import { isDemo, sameWorld } from "../services/demo.js";
import { notifyUser } from "../realtime.js";

// Student side of the college and mentor portals: who the student shares progress with,
// plus the goals and feedback their mentors left for them.
const router = Router();
router.use(requireAuth, requireRole("student"));

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
const collegeName = (c) => c.company || c.name;

const verifiedColleges = (me) => User.find({ role: "college", verified: true, disabled: { $ne: true }, ...sameWorld(me) }).select("name company").sort({ company: 1 });

// Suggest the college whose name matches the school on the student's resume; the student still has to confirm it
function suggest(colleges, school) {
  const s = norm(school);
  if (!s) return null;
  const hit = colleges.find((c) => {
    const n = norm(collegeName(c));
    return n && (n === s || n.includes(s) || s.includes(n));
  });
  return hit ? String(hit._id) : null;
}

const VERIFY_FIRST = { error: "Confirm your email address first, so they know it's really you. You can resend the link from Settings." };

router.get("/", async (req, res) => {
  const me = req.user;
  const [colleges, links, goals, feedback] = await Promise.all([
    verifiedColleges(me),
    Mentorship.find({ student: me._id }).populate("mentor", "name email company"),
    Goal.find({ student: me._id }).populate("mentor", "name").sort({ done: 1, dueAt: 1, createdAt: -1 }),
    Feedback.find({ student: me._id }).populate("mentor", "name").sort({ createdAt: -1 }),
  ]);
  const linked = me.college ? colleges.find((c) => String(c._id) === String(me.college)) : null;
  const school = me.resume?.education?.[0]?.school || "";

  res.json({
    college: linked ? { id: String(linked._id), name: collegeName(linked), linkedAt: me.collegeLinkedAt || null } : null,
    colleges: colleges.map((c) => ({ id: String(c._id), name: collegeName(c) })),
    resumeSchool: school,
    suggestedCollegeId: linked ? null : suggest(colleges, school),
    mentors: links
      .filter((l) => l.mentor && isDemo(l.mentor) === isDemo(me))
      .map((l) => ({ id: String(l._id), status: l.status, invitedBy: l.invitedBy, mentor: { name: l.mentor.name, email: l.mentor.email, company: l.mentor.company || "" }, since: l.acceptedAt || l.createdAt })),
    goals: goals.map((g) => ({ id: String(g._id), title: g.title, detail: g.detail, dueAt: g.dueAt, done: g.done, doneAt: g.doneAt, mentor: g.mentor?.name || "Former mentor", at: g.createdAt })),
    feedback: feedback.map((f) => ({ id: String(f._id), target: f.target, refTitle: f.refTitle, body: f.body, mentor: f.mentor?.name || "Former mentor", at: f.createdAt })),
  });
});

// Linking is the student's consent for that placement cell to see their progress
router.put("/college", async (req, res) => {
  const { collegeId } = req.body || {};
  if (collegeId === null) {
    req.user.college = null;
    req.user.collegeLinkedAt = undefined;
  } else {
    if (req.user.toPublic().needsEmailVerification) return res.status(403).json(VERIFY_FIRST);
    if (!mongoose.isValidObjectId(collegeId)) return res.status(404).json({ error: "College not found" });
    const c = await User.findOne({ _id: collegeId, role: "college", verified: true, disabled: { $ne: true }, ...sameWorld(req.user) });
    if (!c) return res.status(404).json({ error: "College not found" });
    if (String(req.user.college) !== String(c._id)) {
      req.user.college = c._id;
      req.user.collegeLinkedAt = new Date();
    }
  }
  await req.user.save();
  res.json({ ok: true });
});

router.post("/mentors", async (req, res) => {
  if (req.user.toPublic().needsEmailVerification) return res.status(403).json(VERIFY_FIRST);
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  if (!EMAIL.test(email)) return res.status(400).json({ error: "Enter your mentor's email address" });
  const found = await User.findOne({ email, role: "mentor", disabled: { $ne: true } });
  const mentor = found && isDemo(found) === isDemo(req.user) ? found : null;
  if (!mentor) return res.status(404).json({ error: "No mentor account uses that email. Ask your mentor to sign up as a mentor first." });
  if (await Mentorship.exists({ mentor: mentor._id, student: req.user._id })) return res.status(409).json({ error: "You've already invited this mentor" });
  if ((await Mentorship.countDocuments({ student: req.user._id })) >= 5) return res.status(400).json({ error: "You can have up to 5 mentors" });
  const link = await Mentorship.create({ mentor: mentor._id, student: req.user._id, status: "pending", invitedBy: "student" });
  notifyUser(mentor._id, "mentees");
  res.status(201).json({ id: String(link._id), status: link.status });
});

// Cancel an invitation or end a mentorship; the mentor loses access straight away
router.delete("/mentors/:id", async (req, res) => {
  if (mongoose.isValidObjectId(req.params.id)) await Mentorship.deleteOne({ _id: req.params.id, student: req.user._id });
  res.json({ ok: true });
});

router.patch("/goals/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Goal not found" });
  const goal = await Goal.findOne({ _id: req.params.id, student: req.user._id });
  if (!goal) return res.status(404).json({ error: "Goal not found" });
  if (typeof req.body?.done !== "boolean") return res.status(400).json({ error: "Missing done flag" });
  goal.done = req.body.done;
  goal.doneAt = goal.done ? new Date() : undefined;
  await goal.save();
  notifyUser(goal.mentor, "mentees");
  res.json({ ok: true });
});

export default router;
