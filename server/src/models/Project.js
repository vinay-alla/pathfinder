import mongoose from "mongoose";

const milestoneSchema = new mongoose.Schema(
  {
    title: String,
    detail: String,
    done: { type: Boolean, default: false },
    doneAt: Date,
  },
  { _id: false }
);

// A project a student picked from the recommendation engine and is building
const projectSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true },
    summary: String,
    difficulty: { type: String, enum: ["Beginner", "Intermediate", "Advanced"], default: "Intermediate" },
    domain: String,
    stack: String,
    language: String,
    techTags: [String],
    skills: [String], // what finishing this project proves
    features: [String],
    architecture: String, // suggested folder structure
    estimatedHours: Number,
    milestones: [milestoneSchema],
    status: { type: String, enum: ["in_progress", "completed"], default: "in_progress" },
    repoUrl: { type: String, default: "" },
    demoUrl: { type: String, default: "" },
    notes: { type: String, default: "" },
    evidenceSavedAt: Date,
    completedAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model("Project", projectSchema);
