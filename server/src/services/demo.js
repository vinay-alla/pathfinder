// The demo logins are published in the README, so anyone can use them. Demo accounts therefore live
// in their own world: they only ever see other demo accounts, and real accounts never see them.
export const DEMO_DOMAIN = "demo.pathfinder.local";

export const isDemoEmail = (email) => String(email || "").trim().toLowerCase().endsWith(`@${DEMO_DOMAIN}`);
export const isDemo = (user) => isDemoEmail(user?.email);

const DEMO_RX = /@demo\.pathfinder\.local$/;

// Mongo filter for "accounts this user may come across"
export const sameWorld = (user) => ({ email: isDemo(user) ? DEMO_RX : { $not: DEMO_RX } });

// Anything that would lock out or mislead the next visitor is off for shared demo accounts
export function blockDemo(req, res, next) {
  if (!isDemo(req.user)) return next();
  res.status(403).json({ error: "This is a shared demo account, so this is turned off. Create your own free account to use it." });
}
