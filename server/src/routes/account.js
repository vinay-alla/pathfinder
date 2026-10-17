import { Router } from "express";
import bcrypt from "bcryptjs";
import { requireAuth, signToken } from "../middleware/auth.js";
import Project from "../models/Project.js";
import Pipeline from "../models/Pipeline.js";
import Job from "../models/Job.js";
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
  await req.user.save();
  res.json({ user: req.user.toPublic() });
});

router.post("/password", async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== "string" || !(await bcrypt.compare(currentPassword, req.user.passwordHash)))
    return res.status(400).json({ error: "Your current password is incorrect" });
  const pwError = checkPassword(newPassword);
  if (pwError) return res.status(400).json({ error: pwError });
  req.user.passwordHash = await bcrypt.hash(newPassword, 10);
  // Invalidate every other session; hand this one a fresh token
  req.user.tokenVersion = (req.user.tokenVersion || 0) + 1;
  await req.user.save();
  res.json({ token: signToken(req.user) });
});

// Everything stored about the user, as a downloadable JSON file
router.get("/export", async (req, res) => {
  const projects = await Project.find({ user: req.user._id }).lean();
  const data = { exportedAt: new Date(), account: req.user.toPublic(), projects };
  delete data.account.tokenVersion;
  res.set("Content-Disposition", 'attachment; filename="pathfinder-data.json"');
  res.json(data);
});

router.delete("/", async (req, res) => {
  const { password } = req.body || {};
  if (typeof password !== "string" || !(await bcrypt.compare(password, req.user.passwordHash)))
    return res.status(400).json({ error: "Password is incorrect" });
  const id = req.user._id;
  await Promise.all([
    Project.deleteMany({ user: id }),
    Pipeline.deleteMany({ $or: [{ candidate: id }, { recruiter: id }] }),
    Job.deleteMany({ recruiter: id }),
  ]);
  await req.user.deleteOne();
  res.json({ ok: true });
});

export default router;
