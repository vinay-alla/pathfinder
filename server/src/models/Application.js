import mongoose from "mongoose";

// A student applied to a job. Applying is also their consent for that recruiter to see their profile.
// Where they are in the process lives in Pipeline, which the recruiter already works from.
const schema = new mongoose.Schema(
  {
    job: { type: mongoose.Schema.Types.ObjectId, ref: "Job", required: true },
    recruiter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    note: { type: String, default: "" },
  },
  { timestamps: true }
);
schema.index({ job: 1, student: 1 }, { unique: true });

export default mongoose.model("Application", schema);
