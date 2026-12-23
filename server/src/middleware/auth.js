import jwt from "jsonwebtoken";
import User from "../models/User.js";
import { csrfOk, endSession, sessionToken } from "../services/session.js";

/** Checks a session token. Shared by the API and the live connection. With `fields`, only those are read, as a plain object. */
export async function userFromToken(token, fields) {
  if (!token || typeof token !== "string") return { status: 401, error: "Not signed in" };
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return { status: 401, error: "Session expired, please sign in again" };
  }
  const user = await (fields ? User.findById(payload.id).select(`${fields} role email disabled tokenVersion`).lean() : User.findById(payload.id));
  if (!user) return { status: 401, error: "Account not found" };
  // A password change bumps tokenVersion, which signs out older sessions
  if ((payload.v || 0) !== (user.tokenVersion || 0)) return { status: 401, error: "Session expired, please sign in again" };
  if (user.disabled) return { status: 403, error: "This account has been suspended. Contact the Pathfinder admin." };
  return { user };
}

/** Who is asking, if anyone. For pages that work signed out too. */
export const currentUser = async (req) => (await userFromToken(sessionToken(req.headers.cookie))).user || null;

export const requireAuth = signedIn();
/** For busy pages that only need a few fields: a student's whole record is large, and reading it is most of the work. */
export const requireAuthLight = (fields) => signedIn(fields);

function signedIn(fields) {
  return async (req, res, next) => {
    const token = sessionToken(req.headers.cookie);
    const { user, status, error } = await userFromToken(token, fields);
    if (error) {
      if (token && status === 401) endSession(req, res);
      return res.status(status).json({ error });
    }
    // Reading is safe; anything else must prove it came from our own pages
    if (!["GET", "HEAD"].includes(req.method) && !csrfOk(req, token)) return res.status(403).json({ error: "Please reload the page and try again." });
    req.user = user;
    next();
  };
}

export const requireRole =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user?.role) ? next() : res.status(403).json({ error: "You don't have access to this area" });
