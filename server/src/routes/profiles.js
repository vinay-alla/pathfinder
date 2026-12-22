import { Router } from "express";
import rateLimit from "express-rate-limit";
import { requireAuth, requireRole } from "../middleware/auth.js";
import User from "../models/User.js";
import { refreshCard } from "../services/candidates.js";
import { blockDemo } from "../services/demo.js";
import { SITES, SYNC_GAP, explain, isOn, linkProfile, ownProfiles, syncProfile, verifyProfile } from "../services/profiles.js";

// Coding profiles a student links to their account (services/profiles.js)
const router = Router();
router.use(requireAuth, requireRole("student"));

// Linking and checking call the outside service each time
const lookups = rateLimit({
  windowMs: 10 * 60_000,
  limit: 12,
  keyGenerator: (req) => String(req.user._id),
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "That's a lot of tries. Please wait 10 minutes." },
});

router.param("kind", (req, res, next, kind) => {
  if (!Object.hasOwn(SITES, kind)) return res.status(404).json({ error: "Unknown profile" });
  next();
});
function needsService(req, res, next) {
  if (!isOn(req.params.kind)) return res.status(503).json({ error: `${SITES[req.params.kind].name} profiles are turned off on this server.` });
  next();
}
function needsProfile(req, res, next) {
  if (SITES[req.params.kind].linkOnly || !req.user.codingProfiles?.[req.params.kind]?.username) return res.status(400).json({ error: "Link this profile first" });
  next();
}

const reply = async (res, id, extra) => res.json({ profiles: ownProfiles(await User.findById(id)), ...extra });

router.get("/", (req, res) => res.json({ profiles: ownProfiles(req.user) }));

router.put("/:kind", blockDemo, needsService, lookups, async (req, res) => {
  const { kind } = req.params;
  const username = typeof req.body?.username === "string" ? req.body.username.trim().replace(/^@/, "") : "";
  if (!SITES[kind].pattern.test(username)) return res.status(400).json({ error: `Enter your ${SITES[kind].name} username, not a link` });
  try {
    await linkProfile(req.user, kind, username);
  } catch (e) {
    if (!("status" in e)) throw e;
    return res.status(e.status === 404 || e.status === 400 ? 404 : 503).json({ error: explain(kind, e) });
  }
  await reply(res, req.user._id);
});

router.post("/:kind/verify", blockDemo, needsService, needsProfile, lookups, async (req, res) => {
  const { kind } = req.params;
  let found;
  try {
    found = await verifyProfile(req.user, kind);
  } catch (e) {
    if (!("status" in e)) throw e;
    return res.status(503).json({ error: explain(kind, e) });
  }
  if (!found) return res.status(400).json({ error: `The code isn't in your ${SITES[kind].name} ${SITES[kind].proofField} yet. Save it there, wait a minute and check again.` });
  await reply(res, req.user._id);
});

router.post("/:kind/sync", blockDemo, needsService, needsProfile, async (req, res) => {
  const { kind } = req.params;
  // Claimed in the database first, so two clicks at once can't both go through
  const claimed = await User.updateOne(
    { _id: req.user._id, $or: [{ [`codingProfiles.${kind}.triedAt`]: { $lt: new Date(Date.now() - SYNC_GAP) } }, { [`codingProfiles.${kind}.triedAt`]: null }] },
    { $set: { [`codingProfiles.${kind}.triedAt`]: new Date() } }
  );
  if (!claimed.modifiedCount) return res.status(429).json({ error: "This was refreshed in the last 10 minutes. Try again a little later." });
  await syncProfile(req.user, kind).catch(() => {}); // the reason is saved on the profile
  await reply(res, req.user._id);
});

router.delete("/:kind", blockDemo, async (req, res) => {
  await User.updateOne({ _id: req.user._id }, { $unset: { [`codingProfiles.${req.params.kind}`]: 1 } });
  await refreshCard(req.user._id);
  await reply(res, req.user._id);
});

export default router;
