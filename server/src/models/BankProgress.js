import mongoose from "mongoose";

// One student's work on one practice problem
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    problem: { type: String, required: true },
    code: { javascript: String, python: String },
    solvedAt: Date,
    // Python is checked after the reply, since loading it can take a while on a small server
    check: { status: { type: String, enum: ["checking", "passed", "failed"] }, error: String, at: Date },
    verifiedAt: Date, // the server re-ran the solution itself and it passed
  },
  { timestamps: true }
);
schema.index({ user: 1, problem: 1 }, { unique: true });

export default mongoose.model("BankProgress", schema);
