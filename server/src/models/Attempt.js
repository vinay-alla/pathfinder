import mongoose from "mongoose";

// The full record of one practice session (what the student wrote or said and the feedback it got),
// so it can be read again later. The student's activity list keeps only the headline and score.
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    kind: { type: String, enum: ["coding", "speech", "gd"], required: true },
    title: String,
    score: Number,
    mock: { type: Boolean, default: false },
    data: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

export default mongoose.model("Attempt", schema);
