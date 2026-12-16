import mongoose from "mongoose";

// A mentor <-> student link. Students invite a mentor (pending until the mentor accepts);
// admins can assign one directly (active straight away). Mentors only see active mentees.
const mentorshipSchema = new mongoose.Schema(
  {
    mentor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    status: { type: String, enum: ["pending", "active"], default: "pending" },
    invitedBy: { type: String, enum: ["student", "admin"], default: "student" },
    acceptedAt: Date,
  },
  { timestamps: true }
);
mentorshipSchema.index({ mentor: 1, student: 1 }, { unique: true });

export default mongoose.model("Mentorship", mentorshipSchema);
