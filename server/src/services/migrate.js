import User from "../models/User.js";
import { ATS_VERSION, scoreResume } from "./ats.js";
import { refreshOldCards } from "./candidates.js";
import { DEMO_DOMAIN } from "./demo.js";

// Small, repeatable clean-ups run at start-up. Each one only touches records that still need it.
export async function migrate() {
  // Skills used to be "verified" on the student's word alone. Until the repository has been
  // checked they go back to being evidence; the student can verify them again in one click.
  await User.updateMany(
    { email: { $not: new RegExp(`@${DEMO_DOMAIN.replaceAll(".", "\\.")}$`) }, skillVault: { $elemMatch: { status: "verified", checkedAt: null } } },
    { $set: { "skillVault.$[old].status": "evidence" } },
    { arrayFilters: [{ "old.status": "verified", "old.checkedAt": null }] }
  );
  await rescoreResumes();
  // Recruiters' lists need every student's stored summary, worked out the current way
  await refreshOldCards();
}

// Scores from an older ATS version aren't comparable with new ones, so saved scans are worked out
// again from the saved resume and the same keywords. The written suggestions are kept.
export async function rescoreResumes() {
  const old = await User.find({ resumeAts: { $ne: null }, "resumeAts.version": { $ne: ATS_VERSION } }).select("_id");
  for (const { _id } of old) {
    const u = await User.findById(_id);
    const { matched = [], missing = [] } = u.resumeAts.keywords || {};
    u.resumeAts = { ...u.resumeAts, ...scoreResume(u.resume || {}, [...matched, ...missing]) };
    await u.save();
  }
  return old.length;
}
