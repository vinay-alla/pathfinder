import mongoose from "mongoose";
import { bump } from "../services/cache.js";

const jobSchema = new mongoose.Schema(
  {
    recruiter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, trim: true },
    role: { type: String, default: "" }, // one of the Pathfinder target roles
    skills: [String],
    location: { type: String, default: "" },
    type: { type: String, enum: ["", "Full-time", "Internship", "Part-time"], default: "" },
    pay: { type: String, default: "" },
    description: { type: String, default: "" },
    closedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Students' lists of openings are kept for a while; any change here makes them out of date
jobSchema.post("save", () => bump("openings"));
jobSchema.post("deleteOne", { document: true, query: false }, () => bump("openings"));

export default mongoose.model("Job", jobSchema);
