import mongoose from "mongoose";

// The latest result of each outside data source, for "updated ... ago" and the admin page
const feedRunSchema = new mongoose.Schema({
  _id: String, // source id
  triedAt: Date,
  okAt: Date,
  error: { type: String, default: "" }, // empty when the last try worked
  errorAt: Date,
  fetched: Number,
  kept: Number,
  added: Number,
  runs: { type: Number, default: 0 },
  failures: { type: Number, default: 0 },
});

export default mongoose.model("FeedRun", feedRunSchema);
