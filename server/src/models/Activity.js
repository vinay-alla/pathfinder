import mongoose from "mongoose";

// Older entries of a student's activity list. The newest ones stay on the user record, where scores
// are computed from them; see the pre-save hook in User.js.
const schema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  activityId: mongoose.Schema.Types.ObjectId, // the entry's id while it was on the user record
  kind: String,
  title: String,
  score: Number,
  detail: mongoose.Schema.Types.Mixed,
  createdAt: Date,
});
schema.index({ user: 1, createdAt: -1 });

export default mongoose.model("Activity", schema);
