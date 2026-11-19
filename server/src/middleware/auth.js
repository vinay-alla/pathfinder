import jwt from "jsonwebtoken";
import User from "../models/User.js";

export function signToken(user) {
  return jwt.sign({ id: user._id, role: user.role, v: user.tokenVersion || 0 }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

export async function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Not signed in" });

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: "Session expired, please sign in again" });
  }
  const user = await User.findById(payload.id);
  if (!user) return res.status(401).json({ error: "Account not found" });
  // A password change bumps tokenVersion, which signs out older sessions
  if ((payload.v || 0) !== (user.tokenVersion || 0)) return res.status(401).json({ error: "Session expired, please sign in again" });
  if (user.disabled) return res.status(403).json({ error: "This account has been suspended. Contact the Pathfinder admin." });
  req.user = user;
  next();
}

export const requireRole =
  (...roles) =>
  (req, res, next) =>
    roles.includes(req.user?.role) ? next() : res.status(403).json({ error: "You don't have access to this area" });
