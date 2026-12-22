import mongoose from "mongoose";

// How often something was used on one day, by one kind of account. There is deliberately nothing
// here about who, where from, or on what device.
const schema = new mongoose.Schema(
  {
    day: { type: String, required: true }, // India time, YYYY-MM-DD
    kind: { type: String, enum: ["view", "feature"], required: true },
    name: { type: String, required: true },
    role: { type: String, required: true }, // visitor, student, recruiter, ...
    demo: { type: Boolean, default: false },
    n: { type: Number, default: 0 },
    expireAt: { type: Date, index: { expireAfterSeconds: 0 } },
  },
  { versionKey: false }
);
schema.index({ day: 1, kind: 1, name: 1, role: 1, demo: 1 }, { unique: true });

export default mongoose.model("UsageCount", schema);
