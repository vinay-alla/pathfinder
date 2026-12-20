import mongoose from "mongoose";

// A multiple-choice test handed to a student. The answers stay here until each question is answered,
// so the score is always worked out by the server.
const quizSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    topic: String,
    subjects: [String],
    mock: { type: Boolean, default: false }, // sample questions are practice only and never scored
    questions: [{ _id: false, subject: String, question: String, code: String, options: [String], answerIndex: Number, explanation: String }],
    picks: { type: mongoose.Schema.Types.Mixed, default: {} }, // { [index]: option }
    finishedAt: Date,
    score: Number,
    createdAt: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 7 }, // the result is kept in the student's activity
  },
  { minimize: false }
);

export default mongoose.model("Quiz", quizSchema);
