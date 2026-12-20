import mongoose from "mongoose";

// A mock interview: every question asked, the student's answer and the feedback it got
const interviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    mode: String,
    difficulty: String,
    role: String,
    mock: { type: Boolean, default: false }, // true once any part came from sample AI results
    turns: [{ _id: false, question: String, focus: String, primary: Boolean, answer: String, score: Number, feedback: mongoose.Schema.Types.Mixed }],
    answered: { type: Number, default: 0 },
    finishedAt: Date,
    score: Number, // 0-100
  },
  { timestamps: true }
);

export default mongoose.model("Interview", interviewSchema);
