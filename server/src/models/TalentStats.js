import mongoose from "mongoose";
import { isDemoEmail } from "../services/demo.js";

// Totals over every student who is open to recruiters, worked out now and then by services/talent.js
// so that a recruiter's analytics page doesn't read all of them. Nobody is named in here.
const talentStatsSchema = new mongoose.Schema({
  _id: String, // `${world}:${"verified" or "all"}:${job id, or "" for the whole pool}`
  world: { type: String, enum: ["demo", "real"], index: true },
  stats: mongoose.Schema.Types.Mixed,
  at: { type: Date, expires: "1d" },
});

export const worldOf = (user) => (isDemoEmail(user?.email) ? "demo" : "real");

const TalentStats = mongoose.model("TalentStats", talentStatsSchema);
/** Called when a student stops being visible, so that they aren't counted a minute longer. */
export const forgetTalent = (user) => TalentStats.deleteMany({ world: worldOf(user) });
export default TalentStats;
