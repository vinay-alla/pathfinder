import { Router } from "express";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { requireAuth, signToken } from "../middleware/auth.js";

const router = Router();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Self sign-up roles. Admins are created with `npm run create-user`; recruiters need the
// organisation's RECRUITER_SIGNUP_CODE so strangers can't browse student profiles.
const SELF_SIGNUP_ROLES = ["student", "recruiter", "college", "mentor"];
const isStr = (v) => typeof v === "string";

export function checkPassword(password) {
  if (!isStr(password) || password.length < 8) return "Password must be at least 8 characters";
  if (password.length > 72) return "Password must be at most 72 characters";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Password must include at least one letter and one number";
  return null;
}

router.post("/register", async (req, res) => {
  const { name, email, password, role = "student", profile = {}, openToRecruiters = true, signupCode } = req.body || {};
  if (!isStr(name) || !name.trim() || name.length > 80) return res.status(400).json({ error: "Please enter your name (up to 80 characters)" });
  if (!isStr(email) || !EMAIL.test(email.trim()) || email.length > 120) return res.status(400).json({ error: "Please enter a valid email address" });
  const pwError = checkPassword(password);
  if (pwError) return res.status(400).json({ error: pwError });
  if (!SELF_SIGNUP_ROLES.includes(role)) return res.status(400).json({ error: "This role can't be chosen at sign-up" });
  if (role === "recruiter") {
    const code = process.env.RECRUITER_SIGNUP_CODE;
    if (!code) return res.status(403).json({ error: "Recruiter sign-up is closed. Ask the Pathfinder admin for an account." });
    if (signupCode !== code) return res.status(403).json({ error: "Invalid recruiter access code" });
  }

  const normalized = email.trim().toLowerCase();
  if (await User.exists({ email: normalized })) return res.status(409).json({ error: "An account with this email already exists" });

  const user = await User.create({
    name: name.trim(),
    email: normalized,
    role,
    passwordHash: await bcrypt.hash(password, 10),
    openToRecruiters: Boolean(openToRecruiters),
    ...pickProfile(profile),
  });
  res.status(201).json({ token: signToken(user), user: user.toPublic() });
});

router.post("/login", async (req, res) => {
  const { email, password, role } = req.body || {};
  if (!isStr(email) || !isStr(password)) return res.status(400).json({ error: "Enter your email and password" });
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: "Wrong email or password" });
  if (isStr(role) && role !== user.role) return res.status(403).json({ error: `This account is registered as ${user.role}, not ${role}` });
  res.json({ token: signToken(user), user: user.toPublic() });
});

router.get("/me", requireAuth, (req, res) => res.json({ user: req.user.toPublic() }));

router.put("/profile", requireAuth, async (req, res) => {
  Object.assign(req.user, pickProfile(req.body || {}));
  await req.user.save();
  res.json({ user: req.user.toPublic() });
});

const LEVELS = ["beginner", "intermediate", "advanced"];
export function pickProfile(p) {
  const out = {};
  if (Array.isArray(p.interests)) out.interests = p.interests.filter(isStr).slice(0, 20).map((s) => s.slice(0, 60));
  if (LEVELS.includes(p.level)) out.level = p.level;
  if (isStr(p.targetRole)) out.targetRole = p.targetRole.slice(0, 80);
  if (isStr(p.dreamCompany)) out.dreamCompany = p.dreamCompany.slice(0, 80);
  if (p.studyHours !== undefined && Number.isFinite(Number(p.studyHours))) out.studyHours = Math.min(16, Math.max(0.5, Number(p.studyHours)));
  if (typeof p.onboarded === "boolean") out.onboarded = p.onboarded;
  return out;
}

export default router;
