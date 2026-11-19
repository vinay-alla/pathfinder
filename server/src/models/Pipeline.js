import mongoose from "mongoose";

export const STATUSES = ["new", "shortlisted", "interview", "hired", "rejected"];

// One record per recruiter + candidate: where that candidate is in the recruiter's hiring funnel
const pipelineSchema = new mongoose.Schema(
  {
    recruiter: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    candidate: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: STATUSES, default: "new" },
    interviewAt: Date,
    interviewMode: { type: String, default: "" }, // Online | Onsite | Phone
    notes: { type: String, default: "" },
    history: [{ status: String, at: { type: Date, default: Date.now }, _id: false }],
    // When the student-visible part changed (status or interview time); notes edits don't count
    statusChangedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);
pipelineSchema.index({ recruiter: 1, candidate: 1 }, { unique: true });

export default mongoose.model("Pipeline", pipelineSchema);
