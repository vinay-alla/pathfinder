// Sign-in sessions, kept in a cookie that page scripts can't read.
//
// pf_session  httpOnly; the signed session itself. Only sent to /api.
// pf_csrf     readable; a signature of that session. The app repeats it in the X-CSRF-Token header
//             on every change. Another site can make a browser send cookies, but it can't read this
//             one, so it can't produce the header. Being tied to the session, a planted cookie is
//             no use either.
import crypto from "node:crypto";
import jwt from "jsonwebtoken";

const SESSION = "pf_session";
const CSRF = "pf_csrf";
const SIGNUP = "pf_signup";
const DAYS_7 = 7 * 864e5;

export const readCookie = (header, name) =>
  (header || "")
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${name}=`))
    ?.slice(name.length + 1);

export const sessionToken = (cookieHeader) => readCookie(cookieHeader, SESSION) || null;
export const csrfFor = (token) => crypto.createHmac("sha256", process.env.JWT_SECRET).update(`csrf:${token}`).digest("base64url");

// The random id keeps two sign-ins in the same second apart
export const signToken = (user) => jwt.sign({ id: user._id, role: user.role, v: user.tokenVersion || 0 }, process.env.JWT_SECRET, { expiresIn: "7d", jwtid: crypto.randomBytes(9).toString("base64url") });
/** Names one sign-in without giving away its token */
export const sessionId = (token) => crypto.createHash("sha256").update(token).digest("base64url");

// Secure whenever the site is served over HTTPS (the host says so in X-Forwarded-Proto). Plain-http
// installs on localhost or a LAN still work.
const base = (req) => ({ sameSite: "lax", secure: req.secure || (process.env.APP_URL || "").startsWith("https://") });

export function startSession(req, res, user) {
  const token = signToken(user);
  res.cookie(SESSION, token, { ...base(req), httpOnly: true, path: "/api", maxAge: DAYS_7 });
  res.cookie(CSRF, csrfFor(token), { ...base(req), path: "/", maxAge: DAYS_7 });
}

export function endSession(req, res) {
  res.clearCookie(SESSION, { ...base(req), httpOnly: true, path: "/api" });
  res.clearCookie(CSRF, { ...base(req), path: "/" });
}

export function csrfOk(req, token) {
  const sent = Buffer.from(req.get("x-csrf-token") || "");
  const wanted = Buffer.from(csrfFor(token));
  return sent.length === wanted.length && crypto.timingSafeEqual(sent, wanted);
}

// Marks the browser that filled in the sign-up form, see routes/auth.js
export const markSignup = (req, res, nonce) => res.cookie(SIGNUP, nonce, { ...base(req), httpOnly: true, path: "/api/auth", maxAge: 864e5 });
export const signupNonce = (req) => readCookie(req.get("cookie"), SIGNUP);
