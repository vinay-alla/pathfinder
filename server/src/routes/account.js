import { Router } from "express";
import bcrypt from "bcryptjs";
import { requireAuth } from "../middleware/auth.js";
import { endSession, startSession } from "../services/session.js";
import Project from "../models/Project.js";
import Pipeline from "../models/Pipeline.js";
import Activity from "../models/Activity.js";
import Application from "../models/Application.js";
import Attempt from "../models/Attempt.js";
import BankProgress from "../models/BankProgress.js";
import Interview from "../models/Interview.js";
import User from "../models/User.js";
import Mentorship from "../models/Mentorship.js";
import Goal from "../models/Goal.js";
import Feedback from "../models/Feedback.js";
import { deleteUserData } from "../services/accounts.js";
import { checkPassword } from "./auth.js";
import { openJobs } from "./jobs.js";
import { jobMatch } from "../services/matching.js";
import { candidateSummary } from "../services/metrics.js";
import { blockDemo, isDemo } from "../services/demo.js";
import { ownProfiles } from "../services/profiles.js";
import { disconnectUser } from "../realtime.js";
import { listTurn, passwordTurn } from "../middleware/limited.js";

const router = Router();
router.use(requireAuth);

router.put("/settings", blockDemo, async (req, res) => {
  const { name, openToRecruiters } = req.body || {};
  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim() || name.length > 80) return res.status(400).json({ error: "Please enter your name (up to 80 characters)" });
    req.user.name = name.trim();
  }
  if (typeof openToRecruiters === "boolean") req.user.openToRecruiters = openToRecruiters;
  if (typeof req.body?.jobAlerts === "boolean" && req.user.role === "student") req.user.jobAlertsOff = !req.body.jobAlerts;
  if (typeof req.body.company === "string" && req.user.role !== "student") {
    const company = req.body.company.trim().slice(0, 80);
    // A verified college can't rename itself into a different institution
    if (req.user.role === "college" && req.user.verified && company !== req.user.company)
      return res.status(400).json({ error: "Your institution name is locked after verification. Ask the Pathfinder admin to change it." });
    req.user.company = company;
  }
  await req.user.save();
  res.json({ user: req.user.toPublic() });
});

router.post("/password", blockDemo, passwordTurn, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (req.user.passwordHash && (typeof currentPassword !== "string" || !(await bcrypt.compare(currentPassword, req.user.passwordHash))))
    return res.status(400).json({ error: "Your current password is incorrect" });
  const pwError = checkPassword(newPassword);
  if (pwError) return res.status(400).json({ error: pwError });
  req.user.passwordHash = await bcrypt.hash(newPassword, 10);
  // Invalidate every other session; this one gets a fresh cookie
  req.user.tokenVersion = (req.user.tokenVersion || 0) + 1;
  await req.user.save();
  startSession(req, res, req.user);
  disconnectUser(req.user._id); // this tab reconnects with its fresh cookie
  res.json({ ok: true });
});

// Student-facing view of recruiter activity (shortlists, interviews, offers) and mentor
// activity (feedback, goals). Recruiters' private notes are never included.
const STATUS_TEXT = {
  shortlisted: "shortlisted you",
  interview: "scheduled an interview with you",
  hired: "selected you",
  rejected: "decided not to move forward this time",
};

const TARGET_TEXT = {
  general: "left you feedback",
  resume: "left feedback on your resume",
  project: "left feedback on a project",
  speech: "left feedback on a speaking session",
};

// Recruiters hear about new applicants
async function recruiterNotifications(user) {
  const seen = user.notificationsSeenAt || new Date(0);
  const apps = await Application.find({ recruiter: user._id }).sort({ createdAt: -1 }).limit(30).populate("student", "name").populate("job", "title").lean();
  const items = apps
    .filter((a) => a.student && a.job)
    .map((a) => ({ id: String(a._id), status: "application", recruiter: a.student.name, company: a.job.title, message: "applied to your job", to: `/app/candidates/${a.student._id}`, at: a.createdAt, unread: a.createdAt > seen }));
  return { items, unread: items.filter((i) => i.unread).length };
}

// New openings that suit the student, from the last two weeks
async function jobNotifications(user) {
  const me = candidateSummary(user);
  const jobs = await openJobs(user, { createdAt: { $gt: new Date(Date.now() - 14 * 864e5) } });
  return jobs
    .map((j) => ({ j, score: jobMatch(me, j).score }))
    .filter((x) => x.score >= 60)
    .slice(0, 5)
    .map(({ j, score }) => ({ id: `job-${j._id}`, status: "job", recruiter: j.company, company: "", message: `is hiring: ${j.title} (${score}% match)`, to: "/app/jobs", at: j.createdAt }));
}

router.get("/notifications", async (req, res) => {
  if (req.user.role === "recruiter") return res.json(await recruiterNotifications(req.user));
  if (req.user.role === "college") {
    const at = req.user.verified && req.user.verifiedAt;
    const items = at
      ? [{ id: "verified", status: "verified", recruiter: req.user.company || req.user.name, company: "", message: "is verified. Students can now link to you", to: "/app", at, unread: at > (req.user.notificationsSeenAt || 0) }]
      : [];
    return res.json({ items, unread: items.filter((i) => i.unread).length });
  }
  if (req.user.role !== "student") return res.json({ items: [], unread: 0 });
  const [pipes, feedback, goals, jobs] = await Promise.all([
    Pipeline.find({ candidate: req.user._id, status: { $ne: "new" } }).sort({ statusChangedAt: -1 }).limit(50).populate("recruiter", "name company email"),
    Feedback.find({ student: req.user._id }).sort({ createdAt: -1 }).limit(20).populate("mentor", "name"),
    Goal.find({ student: req.user._id }).sort({ createdAt: -1 }).limit(20).populate("mentor", "name"),
    jobNotifications(req.user),
  ]);
  const seen = req.user.notificationsSeenAt || new Date(0);
  const alert = req.user.jobAlert;
  const market =
    alert?.at && !req.user.jobAlertsOff && Date.now() - alert.at < 14 * 864e5
      ? [{ id: `market-${alert.day}`, status: "market", recruiter: "Live jobs", company: "", message: `${alert.count === 1 ? "1 new listing matches" : `${alert.count} new listings match`} you. Best: ${alert.title} at ${alert.company} (${alert.score}%)`, to: "/app/jobs?source=market", at: alert.at }]
      : [];
  const items = [
    ...market,
    ...jobs,
    ...pipes
      .filter((p) => p.recruiter && isDemo(p.recruiter) === isDemo(req.user)) // the recruiter account may have been deleted
      .map((p) => ({
        id: String(p._id),
        status: p.status,
        recruiter: p.recruiter.name,
        company: p.recruiter.company || "",
        message: STATUS_TEXT[p.status],
        interviewAt: p.status === "interview" ? p.interviewAt : null,
        interviewMode: p.status === "interview" ? p.interviewMode : "",
        at: p.statusChangedAt || p.updatedAt,
      })),
    ...feedback
      .filter((f) => f.mentor)
      .map((f) => ({
        id: String(f._id),
        status: "feedback",
        recruiter: f.mentor.name,
        company: "Mentor",
        message: TARGET_TEXT[f.target] + (f.refTitle ? ` (${f.refTitle})` : ""),
        at: f.createdAt,
      })),
    ...goals
      .filter((g) => g.mentor)
      .map((g) => ({ id: String(g._id), status: "goal", recruiter: g.mentor.name, company: "Mentor", message: `set you a goal: ${g.title}`, dueAt: g.dueAt || null, at: g.createdAt })),
  ]
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .slice(0, 50)
    .map((i) => ({ ...i, unread: i.at > seen }));
  res.json({ items, unread: items.filter((i) => i.unread).length });
});

router.post("/notifications/seen", async (req, res) => {
  req.user.notificationsSeenAt = new Date();
  await req.user.save();
  res.json({ ok: true });
});

// Everything stored about the user, as a downloadable JSON file
router.get("/export", listTurn, async (req, res) => {
  const projects = await Project.find({ user: req.user._id }).lean();
  const data = { exportedAt: new Date(), account: req.user.toPublic(), projects };
  data.codingProfiles = Object.fromEntries(Object.entries(ownProfiles(req.user)).filter(([, s]) => s.profile).map(([kind, s]) => [kind, s.profile]));
  data.signInMethods = Object.keys(req.user.toObject().providers || {});
  data.interviews = await Interview.find({ user: req.user._id }).select("-_id -user -__v").lean();
  data.olderActivity = await Activity.find({ user: req.user._id }).sort({ createdAt: 1 }).select("-_id -user -activityId -__v").lean();
  data.practiceSessions = await Attempt.find({ user: req.user._id }).select("-_id -user -__v").lean();
  data.practiceProblems = await BankProgress.find({ user: req.user._id }).select("-_id -user -__v").lean();
  data.applications = (await Application.find({ student: req.user._id }).populate("job", "title").lean()).map((a) => ({ job: a.job?.title, note: a.note, appliedAt: a.createdAt }));
  data.recruiterActivity = (await Pipeline.find({ candidate: req.user._id }).populate("recruiter", "name company").lean()).map((p) => ({
    recruiter: p.recruiter?.name,
    company: p.recruiter?.company,
    status: p.status,
    interviewAt: p.interviewAt,
    updatedAt: p.updatedAt,
  }));
  const [mentors, goals, feedback] = await Promise.all([
    Mentorship.find({ student: req.user._id }).populate("mentor", "name email").lean(),
    Goal.find({ student: req.user._id }).populate("mentor", "name").lean(),
    Feedback.find({ student: req.user._id }).populate("mentor", "name").lean(),
  ]);
  data.mentoring = {
    mentors: mentors.map((m) => ({ mentor: m.mentor?.name, email: m.mentor?.email, status: m.status })),
    goals: goals.map((g) => ({ title: g.title, detail: g.detail, dueAt: g.dueAt, done: g.done, mentor: g.mentor?.name })),
    feedback: feedback.map((f) => ({ target: f.target, about: f.refTitle, body: f.body, mentor: f.mentor?.name, at: f.createdAt })),
  };
  res.set("Content-Disposition", 'attachment; filename="pathfinder-data.json"');
  res.json(data);
});

router.delete("/", blockDemo, async (req, res) => {
  const { password, confirmEmail } = req.body || {};
  const confirmed = req.user.passwordHash
    ? typeof password === "string" && (await bcrypt.compare(password, req.user.passwordHash))
    : typeof confirmEmail === "string" && confirmEmail.trim().toLowerCase() === req.user.email;
  if (!confirmed) return res.status(400).json({ error: req.user.passwordHash ? "Password is incorrect" : "Type your email exactly to confirm" });
  const id = req.user._id;
  if (req.user.role === "admin" && !(await User.countDocuments({ role: "admin", disabled: { $ne: true }, _id: { $ne: id } })))
    return res.status(400).json({ error: "You're the only admin. Make someone else an admin before deleting your account." });
  await deleteUserData(req.user);
  await req.user.deleteOne();
  endSession(req, res);
  res.json({ ok: true });
});

export default router;
