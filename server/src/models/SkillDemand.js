import mongoose from "mongoose";

// What job adverts asked for on one day, for one target role ("" = every technology job)
const skillDemandSchema = new mongoose.Schema({
  day: { type: String, required: true }, // YYYY-MM-DD
  role: { type: String, default: "" },
  listings: { type: Number, required: true }, // different adverts it's based on
  sources: [String],
  skills: [{ _id: false, skill: String, n: Number, share: Number }], // share = % of listings that mention it
  companies: [{ _id: false, name: String, n: Number }],
  locations: [{ _id: false, name: String, n: Number }],
  at: { type: Date, required: true },
});
skillDemandSchema.index({ role: 1, day: -1 }, { unique: true });
skillDemandSchema.index({ at: 1 }, { expireAfterSeconds: 400 * 86400 }); // just over a year of history

export default mongoose.model("SkillDemand", skillDemandSchema);
