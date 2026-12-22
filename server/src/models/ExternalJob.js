import mongoose from "mongoose";

export const MAX_AGE_DAYS = 30;

// A listing from another job site (see services/jobFeeds). Applying happens on that site.
const externalJobSchema = new mongoose.Schema({
  source: { type: String, required: true },
  sourceId: { type: String, required: true },
  title: { type: String, required: true },
  company: { type: String, required: true },
  location: { type: String, default: "" },
  remote: { type: Boolean, default: false },
  type: { type: String, default: "" },
  salaryText: { type: String, default: "" }, // as the source wrote it
  salary: { min: Number, max: Number, currency: String, period: String }, // only when it's clearly a range
  role: { type: String, default: "" }, // the Pathfinder target role its title belongs to
  skills: [String],
  lang: { type: String, default: "en" },
  description: { type: String, default: "" }, // the opening lines, not the whole advert
  url: { type: String, required: true },
  fingerprint: { type: String, index: true },
  postedAt: { type: Date, required: true },
  fetchedAt: { type: Date, required: true },
});
externalJobSchema.index({ source: 1, sourceId: 1 }, { unique: true });
externalJobSchema.index({ postedAt: 1 }, { expireAfterSeconds: MAX_AGE_DAYS * 86400 }); // MongoDB deletes old listings itself

export default mongoose.model("ExternalJob", externalJobSchema);
