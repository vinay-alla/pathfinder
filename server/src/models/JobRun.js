import mongoose from "mongoose";

// The latest run of each scheduled job. lockedUntil stops two triggers running it at once.
const jobRunSchema = new mongoose.Schema({
  _id: String, // job name
  startedAt: Date,
  finishedAt: Date,
  okAt: Date,
  error: { type: String, default: "" },
  result: mongoose.Schema.Types.Mixed,
  trigger: String,
  lockedUntil: { type: Date, default: () => new Date(0) },
});

export default mongoose.model("JobRun", jobRunSchema);
