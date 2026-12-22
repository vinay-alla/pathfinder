// The refreshJobs scheduled job: new listings in, strong matches out to students.
import User from "../models/User.js";
import { notifyUser } from "../realtime.js";
import { dayOf } from "./day.js";
import { refreshFeeds } from "./jobFeeds/index.js";
import { jobMatch } from "./matching.js";
import { candidateSummary } from "./metrics.js";

export const ALERT_SCORE = 70;
const MIN_SKILLS = 3; // a match on one or two skills says little
const TOO_SENIOR = /\b(?:senior|sr|lead|staff|principal|head|director|chief|vp|expert|leiter\w*)\b/i;

export async function refreshJobs() {
  const feeds = await refreshFeeds();
  const added = feeds.flatMap((f) => f.added).filter((j) => j.skills.length >= MIN_SKILLS && !TOO_SENIOR.test(j.title));
  const alerted = added.length ? await alertStudents(added) : 0;
  return { feeds: feeds.map((f) => ({ ...f, added: f.added.length })), alerted };
}

/** At most one alert a day each, only for students who haven't switched them off. */
export async function alertStudents(jobs) {
  const today = dayOf();
  let alerted = 0;
  const students = User.find({ role: "student", disabled: { $ne: true }, jobAlertsOff: { $ne: true }, "jobAlert.day": { $ne: today } }).select("-passwordHash -dsa -vocabDaily").cursor();
  for await (const u of students) {
    const me = candidateSummary(u);
    if (!me.skills.length) continue;
    const fits = jobs.map((j) => ({ j, score: jobMatch(me, j).score })).filter((x) => x.score >= ALERT_SCORE).sort((a, b) => b.score - a.score);
    if (!fits.length) continue;
    const { j, score } = fits[0];
    // Checked again in the update, so two runs at once can't both alert
    const saved = await User.updateOne(
      { _id: u._id, "jobAlert.day": { $ne: today } },
      { $set: { jobAlert: { day: today, at: new Date(), count: fits.length, title: j.title, company: j.company, source: j.source, score } } }
    );
    if (!saved.modifiedCount) continue;
    alerted++;
    notifyUser(u._id, "notification");
    notifyUser(u._id, "market");
  }
  return alerted;
}
