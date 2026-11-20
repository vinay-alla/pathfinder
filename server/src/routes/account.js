import { Router } from "express";
import bcrypt from "bcryptjs";
import { requireAuth, signToken } from "../middleware/auth.js";
import Project from "../models/Project.js";
import Pipeline from "../models/Pipeline.js";
import Job from "../models/Job.js";
import User from "../models/User.js";
import { checkPassword } from "./auth.js";

const router = Router();
router.use(requireAuth);

router.put("/settings", async (req, res) => {
  const { name, openToRecruiters } = req.body || {};
  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim() || name.length > 80) return res.status(400).json({ error: "Please enter your name (up to 80 characters)" });
    req.user.name = name.trim();
  }
  if (typeof openToRecruiters === "boolean") req.user.openToRecruiters = openToRecruiters;
  if (typeof req.body.company === "string" && req.user.role !== "student") req.user.company = req.body.company.trim().slice(0, 80);
  await req.user.save();
  res.json({ user: req.user.toPublic() });
});

router.post("/password", async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (req.user.passwordHash && (typeof currentPassword !== "string" || !(await bcrypt.compare(currentPassword, req.user.passwordHash))))
    return res.status(400).json({ error: "Your current password is incorrect" });
  const pwError = checkPassword(newPassword);
  if (pwError) return res.status(400).json({ error: pwError });
  req.user.passwordHash = await bcrypt.hash(newPassword, 10);
  // Invalidate every other session; hand this one a fresh token
  req.user.tokenVersion = (req.user.tokenVersion || 0) + 1;
  await req.user.save();
  res.json({ token: signToken(req.user) });
});

// Student-facing view of recruiter activity: shortlists, interviews and offers.
// Recruiters' private notes are never included.
const STATUS_TEXT = {
  shortlisted: "shortlisted you",
  interview: "scheduled an interview with you",
  hired: "selected you",
  rejected: "decided not to move forward this time",
};

router.get("/notifications", async (req, res) => {
  if (req.user.role !== "student") return res.json({ items: [], unread: 0 });
  const pipes = await Pipeline.find({ candidate: req.user._id, status: { $ne: "new" } })
    .sort({ statusChangedAt: -1 })
    .limit(50)
    .populate("recruiter", "name company");
  const seen = req.user.notificationsSeenAt || new Date(0);
  const items = pipes
    .filter((p) => p.recruiter) // recruiter account may have been deleted
    .map((p) => ({
      id: String(p._id),
      status: p.status,
      recruiter: p.recruiter.name,
      company: p.recruiter.company || "",
      message: STATUS_TEXT[p.status],
      interviewAt: p.status === "interview" ? p.interviewAt : null,
      interviewMode: p.status === "interview" ? p.interviewMode : "",
      at: p.statusChangedAt || p.updatedAt,
      unread: (p.statusChangedAt || p.updatedAt) > seen,
    }));
  res.json({ items, unread: items.filter((i) => i.unread).length });
});

router.post("/notifications/seen", async (req, res) => {
  req.user.notificationsSeenAt = new Date();
  await req.user.save();
  res.json({ ok: true });
});

// Everything stored about the user, as a downloadable JSON file
router.get("/export", async (req, res) => {
  const projects = await Project.find({ user: req.user._id }).lean();
  const data = { exportedAt: new Date(), account: req.user.toPublic(), projects };
  delete data.account.tokenVersion;
  data.recruiterActivity = (await Pipeline.find({ candidate: req.user._id }).populate("recruiter", "name company").lean()).map((p) => ({
    recruiter: p.recruiter?.name,
    company: p.recruiter?.company,
    status: p.status,
    interviewAt: p.interviewAt,
    updatedAt: p.updatedAt,
  }));
  res.set("Content-Disposition", 'attachment; filename="pathfinder-data.json"');
  res.json(data);
});

router.delete("/", async (req, res) => {
  const { password, confirmEmail } = req.body || {};
  const confirmed = req.user.passwordHash
    ? typeof password === "string" && (await bcrypt.compare(password, req.user.passwordHash))
    : typeof confirmEmail === "string" && confirmEmail.trim().toLowerCase() === req.user.email;
  if (!confirmed) return res.status(400).json({ error: req.user.passwordHash ? "Password is incorrect" : "Type your email exactly to confirm" });
  const id = req.user._id;
  if (req.user.role === "admin" && !(await User.countDocuments({ role: "admin", disabled: { $ne: true }, _id: { $ne: id } })))
    return res.status(400).json({ error: "You're the only admin. Make someone else an admin before deleting your account." });
  await Promise.all([
    Project.deleteMany({ user: id }),
    Pipeline.deleteMany({ $or: [{ candidate: id }, { recruiter: id }] }),
    Job.deleteMany({ recruiter: id }),
  ]);
  await req.user.deleteOne();
  res.json({ ok: true });
});

export default router;
