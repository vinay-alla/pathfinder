// "Continue with Google / Apple / GitHub / email link".
// Each provider only works once its keys are configured; /providers tells the client which are on.
import { log, logError } from "../services/log.js";
import { Router } from "express";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { createRemoteJWKSet, jwtVerify } from "jose";
import User from "../models/User.js";
import LoginLink from "../models/LoginLink.js";
import { isDemoEmail } from "../services/demo.js";
import { mailEnabled, sendLater } from "../services/mailer.js";
import { readCookie, signupNonce, startSession } from "../services/session.js";
import { pickProfile } from "./auth.js";

const router = Router();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const isStr = (v) => typeof v === "string";
const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
const production = () => process.env.NODE_ENV === "production";

// Public base URL for links and OAuth redirects. In production only APP_URL is trusted.
function baseUrl(req) {
  const fromEnv = process.env.APP_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  if (production()) return "";
  return (req.get("origin") || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
}

// Only advertise options that can finish: GitHub and email links need APP_URL in production, and
// email links need a mail server (in development the link is shown on screen instead)
router.get("/providers", (_req, res) => {
  const hasBaseUrl = Boolean(process.env.APP_URL) || !production();
  res.json({
    google: process.env.GOOGLE_CLIENT_ID ? { clientId: process.env.GOOGLE_CLIENT_ID } : null,
    apple: process.env.APPLE_CLIENT_ID ? { clientId: process.env.APPLE_CLIENT_ID } : null,
    github: Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) && hasBaseUrl,
    email: !production() || (mailEnabled() && hasBaseUrl),
  });
});

// This person has just proven they own the email. If the account was opened with a password but nobody
// ever proved the email, someone else may have opened it, so that password and its sessions stop working.
export function claimEmail(user) {
  if (user.emailVerified) return;
  if (user.passwordHash) {
    user.passwordHash = undefined;
    user.tokenVersion = (user.tokenVersion || 0) + 1;
  }
  user.emailVerified = true;
}

/**
 * Find the user for a verified identity, linking it to an existing account with the same
 * verified email, or create a new student account.
 */
async function signInWithIdentity({ provider, subject, email, name, extra = {} }) {
  const key = `providers.${provider}`;
  let user = await User.findOne({ [key]: subject });
  let isNew = false;
  if (!user && email) {
    user = await User.findOne({ email: email.toLowerCase() });
    if (user) {
      claimEmail(user);
      user.set(key, subject); // same verified email: link the provider
    }
  }
  if (!user) {
    if (!email) throw Object.assign(new Error("Your account didn't share an email address. Try another sign-in option."), { status: 400 });
    user = new User({
      name: (name || email.split("@")[0]).slice(0, 80),
      email: email.toLowerCase(),
      role: "student",
      emailVerified: true,
      openToRecruiters: extra.openToRecruiters === true,
      ...pickProfile(extra.profile || {}),
    });
    user.set(key, subject);
    isNew = true;
  }
  if (user.disabled) throw Object.assign(new Error("This account has been suspended. Contact the Pathfinder admin."), { status: 403 });
  if (extra.githubUsername) user.githubUsername = extra.githubUsername;
  await user.save();
  return { account: user, isNew };
}

/** Starts the session and answers with the account. */
function welcome(req, res, { account, isNew }) {
  startSession(req, res, account);
  res.json({ user: account.toPublic(), isNew });
}

const sendIdentityError = (res, err) => res.status(err.status || 401).json({ error: err.status ? err.message : "Sign-in could not be verified. Please try again." });

// ---- Google (Google Identity Services ID token) ------------------------------------
const googleKeys = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

router.post("/google", async (req, res) => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) return res.status(503).json({ error: "Google sign-in isn't set up on this server yet." });
  const { credential, profile, openToRecruiters } = req.body || {};
  if (!isStr(credential)) return res.status(400).json({ error: "Missing Google credential" });
  try {
    const { payload } = await jwtVerify(credential, googleKeys, { issuer: ["https://accounts.google.com", "accounts.google.com"], audience: clientId });
    if (!payload.email_verified) return res.status(400).json({ error: "Your Google email isn't verified." });
    welcome(req, res, await signInWithIdentity({ provider: "google", subject: payload.sub, email: payload.email, name: payload.name, extra: { profile, openToRecruiters } }));
  } catch (err) {
    sendIdentityError(res, err);
  }
});

// ---- Apple (Sign in with Apple JS, popup mode) ------------------------------------
const appleKeys = createRemoteJWKSet(new URL("https://appleid.apple.com/auth/keys"));

router.post("/apple", async (req, res) => {
  const clientId = process.env.APPLE_CLIENT_ID;
  if (!clientId) return res.status(503).json({ error: "Apple sign-in isn't set up on this server yet." });
  const { idToken, name, profile, openToRecruiters } = req.body || {};
  if (!isStr(idToken)) return res.status(400).json({ error: "Missing Apple token" });
  try {
    const { payload } = await jwtVerify(idToken, appleKeys, { issuer: "https://appleid.apple.com", audience: clientId });
    if (String(payload.email_verified) !== "true" && payload.email) return res.status(400).json({ error: "Your Apple email isn't verified." });
    // Apple only sends the user's name on the very first sign-in, from the browser
    const fullName = isStr(name) ? name.trim().slice(0, 80) : "";
    welcome(req, res, await signInWithIdentity({ provider: "apple", subject: payload.sub, email: payload.email, name: fullName, extra: { profile, openToRecruiters } }));
  } catch (err) {
    sendIdentityError(res, err);
  }
});

// ---- GitHub (OAuth web flow) -------------------------------------------------------
const STATE_COOKIE = "pf_gh_state";
const STATE_OPTIONS = { httpOnly: true, sameSite: "lax", path: "/api/auth/github" };

router.get("/github/start", (req, res) => {
  if (!process.env.GITHUB_CLIENT_ID || !process.env.GITHUB_CLIENT_SECRET) return res.redirect("/login?error=github_not_configured");
  const base = baseUrl(req);
  if (!base) return res.redirect("/login?error=app_url_missing");
  // Signed, short-lived state, tied to this browser by a cookie, protects the callback against forged requests
  const nonce = crypto.randomBytes(16).toString("hex");
  res.cookie(STATE_COOKIE, nonce, { ...STATE_OPTIONS, secure: production(), maxAge: 10 * 60 * 1000 });
  const state = jwt.sign({ n: sha256(nonce) }, process.env.JWT_SECRET, { expiresIn: "10m" });
  const url = new URL("https://github.com/login/oauth/authorize");
  url.searchParams.set("client_id", process.env.GITHUB_CLIENT_ID);
  url.searchParams.set("redirect_uri", `${base}/api/auth/github/callback`);
  url.searchParams.set("scope", "read:user user:email");
  url.searchParams.set("state", state);
  res.redirect(url.toString());
});

router.get("/github/callback", async (req, res) => {
  const base = baseUrl(req) || "";
  const fail = (code) => res.redirect(`${base}/login?error=${code}`);
  const { code, state } = req.query;
  try {
    const { n } = jwt.verify(String(state || ""), process.env.JWT_SECRET);
    const nonce = readCookie(req.get("cookie"), STATE_COOKIE);
    res.clearCookie(STATE_COOKIE, STATE_OPTIONS);
    if (!nonce || n !== sha256(nonce)) return fail("github_state");
  } catch {
    return fail("github_state");
  }
  if (!code) return fail("github_denied");
  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({ client_id: process.env.GITHUB_CLIENT_ID, client_secret: process.env.GITHUB_CLIENT_SECRET, code, redirect_uri: `${base}/api/auth/github/callback` }),
    }).then((r) => r.json());
    if (!tokenRes.access_token) return fail("github_token");
    const gh = (path) => fetch(`https://api.github.com${path}`, { headers: { Authorization: `Bearer ${tokenRes.access_token}`, "User-Agent": "Pathfinder" } }).then((r) => r.json());
    const [profile, emails] = await Promise.all([gh("/user"), gh("/user/emails")]);
    const primary = Array.isArray(emails) ? emails.find((e) => e.primary && e.verified) || emails.find((e) => e.verified) : null;
    const result = await signInWithIdentity({
      provider: "github",
      subject: String(profile.id),
      email: primary?.email,
      name: profile.name || profile.login,
      extra: { githubUsername: profile.login },
    });
    startSession(req, res, result.account);
    res.redirect(`${base}/oauth/complete`);
  } catch (err) {
    logError(err, "GitHub sign-in failed");
    fail("github_failed");
  }
});

// ---- Email sign-in link ----------------------------------------------------------
const LINK_TTL_MS = 15 * 60 * 1000;
const GENERIC = "Check your inbox: we've sent you a sign-in link. It works for 15 minutes.";

router.post("/email-link", async (req, res) => {
  const { email, name, profile, openToRecruiters } = req.body || {};
  if (!isStr(email) || !EMAIL.test(email.trim())) return res.status(400).json({ error: "Please enter a valid email address" });
  const normalized = email.trim().toLowerCase();
  const existing = await User.findOne({ email: normalized });
  if (isDemoEmail(normalized)) return res.status(400).json({ error: "Use your own email address" });
  if (existing?.disabled) return res.json({ message: GENERIC });

  const base = baseUrl(req);
  if (!base) {
    log.error("APP_URL is not set, so sign-in links can't be sent");
    return res.json({ message: GENERIC });
  }
  const token = crypto.randomBytes(32).toString("base64url");
  await LoginLink.create({
    email: normalized,
    tokenHash: sha256(token),
    name: !existing && isStr(name) && name.trim() ? name.trim().slice(0, 80) : undefined,
    profile: existing ? undefined : pickProfile(profile || {}),
    openToRecruiters: existing ? undefined : openToRecruiters === true,
    expiresAt: new Date(Date.now() + LINK_TTL_MS),
  });
  const url = `${base}/auth/email-link?token=${token}`;
  // Same reply either way; only the inbox learns whether there's an account
  const note = existing ? "" : " You don't have an account yet, so opening it creates one.";
  sendLater({
      to: normalized,
      subject: "Your Pathfinder sign-in link",
      text: `Open this link within 15 minutes to sign in to Pathfinder.${note}\n\n${url}\n\nIf you didn't ask for this, ignore this email.`,
      html: `<div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:auto;color:#0b1533"><h2>Sign in to Pathfinder</h2><p>This link works for 15 minutes.${note}</p><p><a href="${url}" style="display:inline-block;background:#2563eb;color:#fff;padding:12px 20px;border-radius:12px;font-weight:600;text-decoration:none">Sign in</a></p><p style="color:#64748b;font-size:13px">If you didn't ask for this, ignore this email.</p></div>`,
  });
  res.json({ message: GENERIC, ...(!production() && !process.env.SMTP_URL ? { devLoginUrl: url } : {}) });
});

router.post("/email-link/verify", async (req, res) => {
  const { token } = req.body || {};
  if (!isStr(token) || token.length < 20) return res.status(400).json({ error: "This sign-in link is invalid" });
  // findOneAndDelete makes the link single-use even under double clicks
  const link = await LoginLink.findOneAndDelete({ tokenHash: sha256(token), expiresAt: { $gt: new Date() } });
  if (!link) return res.status(400).json({ error: "This sign-in link has expired or was already used. Request a new one." });
  let user = await User.findOne({ email: link.email });
  let isNew = false;
  if (!user) {
    // A sign-up password counts only in the browser that chose it: anyone can type your address
    const sameBrowser = link.nonceHash && link.nonceHash === sha256(signupNonce(req) || "");
    user = await User.create({ name: link.name || link.email.split("@")[0], email: link.email, role: link.role || "student", ...(sameBrowser && { passwordHash: link.passwordHash }), emailVerified: true, openToRecruiters: link.openToRecruiters === true, ...(link.profile || {}) });
    isNew = true;
  }
  if (user.disabled) return res.status(403).json({ error: "This account has been suspended. Contact the Pathfinder admin." });
  claimEmail(user);
  await user.save();
  welcome(req, res, { account: user, isNew });
});

export default router;
