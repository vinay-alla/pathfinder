import mongoose from "mongoose";

// Single-use "sign in with email" link. Only a SHA-256 of the emailed token is stored.
// For new users it also carries what they entered at sign-up, applied when the link is opened.
const loginLinkSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, lowercase: true, trim: true },
    tokenHash: { type: String, required: true, unique: true },
    name: String,
    profile: mongoose.Schema.Types.Mixed,
    openToRecruiters: Boolean,
    // Password sign-ups: the password is only used if the link is opened in the browser that chose it
    role: String,
    passwordHash: String,
    nonceHash: String,
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true }
);
// MongoDB removes expired links automatically
loginLinkSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("LoginLink", loginLinkSchema);
