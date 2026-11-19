import mongoose from "mongoose";

export const FEEDBACK_TARGETS = ["general", "resume", "project", "speech"];

// Written feedback from a mentor to a mentee, optionally about one resume / project / speech session
const feedbackSchema = new mongoose.Schema(
  {
    mentor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    target: { type: String, enum: FEEDBACK_TARGETS, default: "general" },
    refId: { type: String, default: "" }, // project id or speech activity id
    refTitle: { type: String, default: "" },
    body: { type: String, required: true, maxlength: 4000 },
  },
  { timestamps: true }
);

export default mongoose.model("Feedback", feedbackSchema);
