import { log, logError } from "../services/log.js";
import { Router } from "express";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import LoginLink from "../models/LoginLink.js";
import { requireAuth } from "../middleware/auth.js";
import { isDemoEmail } from "../services/demo.js";
import { alreadyRegisteredEmail, confirmSignupEmail, mailEnabled, resetEmail, sendLater, sendMail, verifyEmail } from "../services/mailer.js";
import { disconnectSession } from "../realtime.js";
import { csrfOk, endSession, markSignup, sessionToken, startSession } from "../services/session.js";
import { passwordTurn } from "../middleware/limited.js";

const router = Router();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Self sign-up roles. Admins are created with `npm run create-user`; recruiters need the
// organisation's RECRUITER_SIGNUP_CODE so strangers can't browse student profiles.
const SELF_SIGNUP_ROLES = ["student", "recruiter", "college", "mentor"];
const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
const isStr = (v) => typeof v === "string";

export function checkPassword(password) {
  if (!isStr(password) || password.length < 8) return "Password must be at least 8 characters";
  if (password.length > 72) return "Password must be at most 72 characters";
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return "Password must include at least one letter and one number";
  return null;
}

// With email set up, sign-up answers the same way whether or not the address already has an account,
// and the inbox decides what happens next. Without it there's no other way to tell someone their
// address is taken, so sign-up is immediate and says so.
const CHECK_INBOX = "Check your inbox: we've sent you an email to finish signing up. The link works for 24 hours.";

router.post("/register", passwordTurn, async (req, res) => {
  const { name, email, password, role = "student", profile = {}, openToRecruiters = false, signupCode } = req.body || {};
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
  if (isDemoEmail(normalized)) return res.status(400).json({ error: "Use your own email address" });
  const exists = await User.exists({ email: normalized });
  const passwordHash = await bcrypt.hash(password, 10); // always, so both answers take as long

  if (mailEnabled()) {
    const base = linkBase(req);
    if (!base) {
      log.error("APP_URL is not set, so sign-up links can't be sent");
      return res.status(503).json({ error: "Email sign-up isn't available right now. Use Google or GitHub instead." });
    }
    // The link proves the inbox; the cookie proves it's the same person who chose this password.
    // Without the cookie the account is still theirs, but this password isn't used.
    const nonce = crypto.randomBytes(24).toString("base64url");
    markSignup(req, res, nonce);
    if (exists) sendLater({ to: normalized, ...alreadyRegisteredEmail({ url: `${base}/login` }) });
    else {
      const token = crypto.randomBytes(32).toString("base64url");
      await LoginLink.create({
        email: normalized,
        tokenHash: sha256(token),
        name: name.trim(),
        role,
        passwordHash,
        nonceHash: sha256(nonce),
        profile: pickProfile(profile),
        openToRecruiters: openToRecruiters === true,
        expiresAt: new Date(Date.now() + VERIFY_TTL_MS),
      });
      sendLater({ to: normalized, ...confirmSignupEmail({ name: name.trim(), url: `${base}/auth/email-link?token=${token}` }) });
    }
    return res.status(202).json({ message: CHECK_INBOX });
  }

  if (exists) return res.status(409).json({ error: "An account with this email already exists" });
  const user = await User.create({
    name: name.trim(),
    email: normalized,
    role,
    passwordHash,
    openToRecruiters: openToRecruiters === true,
    ...pickProfile(profile),
  });
  startSession(req, res, user);
  res.status(201).json({ user: user.toPublic() });
});

// Compared against when there's no such account (or no password), so a wrong guess always takes as long
const NOBODY = bcrypt.hashSync(crypto.randomBytes(16).toString("hex"), 10);

router.post("/login", passwordTurn, async (req, res) => {
  const { email, password, role } = req.body || {};
  if (!isStr(email) || !isStr(password)) return res.status(400).json({ error: "Enter your email and password" });
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  const right = await bcrypt.compare(password, user?.passwordHash || NOBODY);
  if (!right || !user?.passwordHash) return res.status(401).json({ error: "Wrong email or password. If you usually sign in with Google, GitHub or an email link, use that instead." });
  if (user.disabled) return res.status(403).json({ error: "This account has been suspended. Contact the Pathfinder admin." });
  if (isStr(role) && role !== user.role) return res.status(403).json({ error: `This account is registered as ${user.role}, not ${role}` });
  startSession(req, res, user);
  res.json({ user: user.toPublic() });
});

router.post("/logout", (req, res) => {
  const token = sessionToken(req.headers.cookie);
  if (token && !csrfOk(req, token)) return res.status(403).json({ error: "Please reload the page and try again." });
  endSession(req, res);
  if (token) disconnectSession(token);
  res.json({ ok: true });
});

// ---- Password reset -----------------------------------------------------------
const RESET_TTL_MS = 30 * 60 * 1000;
const GENERIC = "If an account exists for that email, we've sent a link to reset the password.";

router.post("/forgot", async (req, res) => {
  const { email } = req.body || {};
  if (!isStr(email) || !EMAIL.test(email.trim())) return res.status(400).json({ error: "Please enter a valid email address" });
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (process.env.NODE_ENV === "production" && !mailEnabled())
    return res.status(503).json({ error: "Password reset emails aren't available yet. Sign in with Google or GitHub using the same email instead." });
  if (isDemoEmail(email)) return res.json({ message: GENERIC });
  // Same response whether or not the account exists, so emails can't be probed
  if (!user) return res.json({ message: GENERIC });

  const token = crypto.randomBytes(32).toString("base64url");
  user.resetTokenHash = sha256(token);
  user.resetTokenExpires = new Date(Date.now() + RESET_TTL_MS);
  await user.save();

  const base = linkBase(req);
  if (!base) {
    log.error("APP_URL is not set, so password reset links can't be sent");
    return res.json({ message: GENERIC });
  }
  const url = `${base}/reset-password?token=${token}`;
  sendLater({ to: user.email, ...resetEmail({ name: user.name, url }) }); // not awaited: waiting would show the account exists
  res.json({ message: GENERIC, ...(process.env.NODE_ENV !== "production" && !process.env.SMTP_URL ? { devResetUrl: url } : {}) });
});

router.post("/reset", passwordTurn, async (req, res) => {
  const { token, password } = req.body || {};
  if (!isStr(token) || token.length < 20) return res.status(400).json({ error: "This reset link is invalid" });
  const pwError = checkPassword(password);
  if (pwError) return res.status(400).json({ error: pwError });
  const user = await User.findOne({ resetTokenHash: sha256(token), resetTokenExpires: { $gt: new Date() } });
  if (!user) return res.status(400).json({ error: "This reset link has expired or was already used. Request a new one." });

  user.passwordHash = await bcrypt.hash(password, 10);
  user.emailVerified = true; // the link only ever went to their inbox
  user.resetTokenHash = undefined;
  user.resetTokenExpires = undefined;
  user.tokenVersion = (user.tokenVersion || 0) + 1; // sign out every other session
  await user.save();
  startSession(req, res, user);
  res.json({ user: user.toPublic() });
});

// ---- Email verification ---------------------------------------------------------
const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;

// Never build emailed links from request headers in production (Origin/Host can be forged
// to send a real token to an attacker's site). Development falls back to the local origin.
function linkBase(req) {
  const production = process.env.NODE_ENV === "production";
  return (process.env.APP_URL || (production ? "" : req.get("origin") || `${req.protocol}://${req.get("host")}`)).replace(/\/$/, "");
}

async function sendVerification(req, user) {
  const base = linkBase(req);
  if (!base) return null;
  const token = crypto.randomBytes(32).toString("base64url");
  user.verifyTokenHash = sha256(token);
  user.verifyTokenExpires = new Date(Date.now() + VERIFY_TTL_MS);
  user.verifySentAt = new Date();
  await user.save();
  const url = `${base}/verify-email?token=${token}`;
  try {
    await sendMail({ to: user.email, ...verifyEmail({ name: user.name, url }) });
  } catch (err) {
    logError(err, "verification email not sent");
  }
  return url;
}

router.post("/verify-email/send", requireAuth, async (req, res) => {
  if (req.user.emailVerified) return res.json({ message: "Your email is already verified." });
  if (process.env.NODE_ENV === "production" && !mailEnabled()) return res.status(503).json({ error: "Verification emails aren't available yet." });
  if (req.user.verifySentAt && Date.now() - req.user.verifySentAt < 60_000) return res.status(429).json({ error: "We just sent you a link. Check your inbox, or try again in a minute." });
  const url = await sendVerification(req, req.user);
  res.json({ message: "We've sent you a new link. It works for 24 hours.", ...(process.env.NODE_ENV !== "production" && !mailEnabled() ? { devVerifyUrl: url } : {}) });
});

// Needs a signed-in session as well as the link: if a stranger signed up with your email, opening
// the link from your inbox must not confirm their account.
router.post("/verify-email", requireAuth, async (req, res) => {
  const { token } = req.body || {};
  const u = req.user;
  if (u.emailVerified) return res.json({ user: u.toPublic() });
  if (!isStr(token) || !u.verifyTokenHash || u.verifyTokenHash !== sha256(token) || !(u.verifyTokenExpires > new Date()))
    return res.status(400).json({ error: "This link has expired or belongs to another account. Send yourself a new one." });
  u.emailVerified = true;
  u.verifyTokenHash = undefined;
  u.verifyTokenExpires = undefined;
  await u.save();
  res.json({ user: u.toPublic() });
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
