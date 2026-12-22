import jwt from "jsonwebtoken";
import User from "../models/User.js";

export function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role, v: user.tokenVersion || 0 }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

/** Checks a session token. Shared by the API and the live connection. */
export async function userFromToken(token) {
  if (!token || typeof token !== "string") return { status: 401, error: "Not signed in" };
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return { status: 401, error: "Session expired, please sign in again" };
  }
  const user = await User.findById(payload.id);
  if (!user) return { status: 401, error: "Account not found" };
  // A password change bumps tokenVersion, which signs out older sessions
  if ((payload.v || 0) !== (user.tokenVersion || 0)) return { status: 401, error: "Session expired, please sign in again" };
  if (user.disabled) return { status: 403, error: "This account has been suspended. Contact the Pathfinder admin." };
  return { user };
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const { user, status, error } = await userFromToken(header.startsWith("Bearer ") ? header.slice(7) : null);
  if (error) return res.status(status).json({ error });
  req.user = user;
  next();
}

export const requireRole =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user?.role) ? next() : res.status(403).json({ error: "You don't have access to this area" });
