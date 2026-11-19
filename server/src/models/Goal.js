import mongoose from "mongoose";

// A goal a mentor sets for a mentee; the student ticks it off
const goalSchema = new mongoose.Schema(
  {
    mentor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true, maxlength: 120 },
    detail: { type: String, default: "", maxlength: 1000 },
    dueAt: Date,
    done: { type: Boolean, default: false },
    doneAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model("Goal", goalSchema);
