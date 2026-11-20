import { Router } from "express";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { requireAuth, signToken } from "../middleware/auth.js";
import { resetEmail, sendMail } from "../services/mailer.js";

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
  if (user && !user.passwordHash)
    return res.status(400).json({ error: "This account signs in with Google, Apple, GitHub or an email link. Use one of those, or set a password from Settings." });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) return res.status(401).json({ error: "Wrong email or password" });
  if (user.disabled) return res.status(403).json({ error: "This account has been suspended. Contact the Pathfinder admin." });
  if (isStr(role) && role !== user.role) return res.status(403).json({ error: `This account is registered as ${user.role}, not ${role}` });
  res.json({ token: signToken(user), user: user.toPublic() });
});

// ---- Password reset -----------------------------------------------------------
const RESET_TTL_MS = 30 * 60 * 1000;
const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
const GENERIC = "If an account exists for that email, we've sent a link to reset the password.";

router.post("/forgot", async (req, res) => {
  const { email } = req.body || {};
  if (!isStr(email) || !EMAIL.test(email.trim())) return res.status(400).json({ error: "Please enter a valid email address" });
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  // Same response whether or not the account exists, so emails can't be probed
  if (!user) return res.json({ message: GENERIC });

  const token = crypto.randomBytes(32).toString("base64url");
  user.resetTokenHash = sha256(token);
  user.resetTokenExpires = new Date(Date.now() + RESET_TTL_MS);
  await user.save();

  // Never build emailed links from request headers in production (Origin/Host can be forged
  // to send a real token to an attacker's site). Development falls back to the local origin.
  const production = process.env.NODE_ENV === "production";
  const base = (process.env.APP_URL || (production ? "" : req.get("origin") || `${req.protocol}://${req.get("host")}`)).replace(/\/$/, "");
  if (!base) {
    console.error("[auth] APP_URL is not set; cannot send password reset links in production.");
    return res.json({ message: GENERIC });
  }
  const url = `${base}/reset-password?token=${token}`;
  try {
    await sendMail({ to: user.email, ...resetEmail({ name: user.name, url }) });
  } catch (err) {
    console.error("[mail] reset email failed:", err.message);
  }
  res.json({ message: GENERIC, ...(process.env.NODE_ENV !== "production" && !process.env.SMTP_URL ? { devResetUrl: url } : {}) });
});

router.post("/reset", async (req, res) => {
  const { token, password } = req.body || {};
  if (!isStr(token) || token.length < 20) return res.status(400).json({ error: "This reset link is invalid" });
  const pwError = checkPassword(password);
  if (pwError) return res.status(400).json({ error: pwError });
  const user = await User.findOne({ resetTokenHash: sha256(token), resetTokenExpires: { $gt: new Date() } });
  if (!user) return res.status(400).json({ error: "This reset link has expired or was already used. Request a new one." });

  user.passwordHash = await bcrypt.hash(password, 10);
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  user.tokenVersion = (user.tokenVersion || 0) + 1; // sign out every other session
  await user.save();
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
  if (p.expectedPackage && typeof p.expectedPackage === "object") {
    const min = Number(p.expectedPackage.min), max = Number(p.expectedPackage.max);
    if (Number.isFinite(min) && Number.isFinite(max) && min > 0 && max >= min && max <= 500) out.expectedPackage = { min, max };
  }
  if (p.studyWindow && typeof p.studyWindow === "object") {
    const t = /^([01]\d|2[0-3]):[0-5]\d$/;
    const { start, end, days } = p.studyWindow;
    if (t.test(start) && t.test(end) && Array.isArray(days)) {
      const valid = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
      out.studyWindow = { start, end, days: valid.filter((d) => days.includes(d)) };
    }
  }
  return out;
}

export default router;
