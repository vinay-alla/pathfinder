import mongoose from "mongoose";

// One student's work on one practice problem
const schema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    problem: { type: String, required: true },
    code: { javascript: String, python: String },
    solvedAt: Date,
    verifiedAt: Date, // the server re-ran the solution itself and it passed
  },
  { timestamps: true }
);
schema.index({ user: 1, problem: 1 }, { unique: true });

export default mongoose.model("BankProgress", schema);
