import mongoose from "mongoose";

const stageSchema = new mongoose.Schema(
  {
    title: String,
    description: String,
    level: String,
    hours: Number,
    topics: [
      {
        title: String,
        done: { type: Boolean, default: false },
        resources: [{ type: { type: String }, title: String, url: String }],
        // Learn Module: each roadmap topic is a lesson; content is generated once and cached here
        lesson: mongoose.Schema.Types.Mixed,
        quizScore: Number,
        completedAt: Date,
        lastOpenedAt: Date,
      },
    ],
  },
  { _id: false }
);

const activitySchema = new mongoose.Schema(
  {
    kind: { type: String, enum: ["coding", "mcq", "interview", "skillgap", "roadmap", "resume", "speech", "gd", "vocab", "project", "lesson", "dsa"] },
    title: String,
    score: Number,
    detail: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String }, // absent for accounts that only use Google/Apple/GitHub/email-link sign-in
    providers: { google: String, apple: String, github: String }, // provider user ids
    githubUsername: { type: String, default: "" },
    role: {
      type: String,
      enum: ["student", "recruiter", "college", "mentor", "admin"],
      default: "student",
    },

    // Onboarding
    interests: [String],
    level: { type: String, enum: ["beginner", "intermediate", "advanced"], default: "beginner" },
    targetRole: { type: String, default: "" },
    dreamCompany: { type: String, default: "" },
    studyHours: { type: Number, default: 2 },
    expectedPackage: { min: Number, max: Number }, // CTC in lakhs per annum
    studyWindow: { start: String, end: String, days: [String] }, // e.g. 19:00 to 21:00 on weekdays
    onboarded: { type: Boolean, default: false },
    // Students choose whether recruiters can find them (asked at sign-up, changeable in Settings)
    openToRecruiters: { type: Boolean, default: false },
    tokenVersion: { type: Number, default: 0 },
    disabled: { type: Boolean, default: false }, // suspended by an admin
    company: { type: String, default: "" }, // recruiters: shown to students they contact; college: institution name
    // College accounts: an admin confirms the account really is that college's placement cell
    // before students can link to it or it can see any student data
    verified: { type: Boolean, default: false },
    // Students: the college placement cell they chose to share progress with (their consent)
    college: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    collegeLinkedAt: Date,
    notificationsSeenAt: { type: Date, default: () => new Date(0) },
    // Password reset: only a SHA-256 of the emailed token is stored
    resetTokenHash: { type: String, index: true, sparse: true },
    resetTokenExpires: Date,

    // AI outputs
    skillGap: mongoose.Schema.Types.Mixed,
    roadmap: { stages: [stageSchema], generatedAt: Date },
    resume: mongoose.Schema.Types.Mixed, // see services/ats.js for the shape
    resumeAts: mongoose.Schema.Types.Mixed, // last ATS report
    dsa: { type: mongoose.Schema.Types.Mixed, default: {} }, // { [problemId]: { status, bookmarked, notes, updatedAt, solvedAt } }
    vocabDaily: mongoose.Schema.Types.Mixed, // { date, words } cached daily word set
    // Skill Vault: one entry per (skill, project) backed by project evidence
    skillVault: [
      {
        skill: String,
        project: { type: mongoose.Schema.Types.ObjectId, ref: "Project" },
        projectTitle: String,
        status: { type: String, enum: ["evidence", "verified"], default: "evidence" },
        repoUrl: String,
        demoUrl: String,
        milestonesDone: Number,
        milestonesTotal: Number,
        updatedAt: Date,
        _id: false,
      },
    ],

    activities: [activitySchema],
    activeDays: [String], // YYYY-MM-DD, used for streaks
  },
  { timestamps: true }
);

userSchema.methods.toPublic = function () {
  const o = this.toObject();
  o.hasPassword = Boolean(o.passwordHash);
  delete o.passwordHash;
  delete o.providers;
  delete o.tokenVersion;
  delete o.resetTokenHash;
  delete o.resetTokenExpires;
  // Lesson bodies are large; the Learn API serves them one at a time
  for (const s of o.roadmap?.stages || []) for (const t of s.topics || []) delete t.lesson;
  return o;
};

userSchema.methods.markActive = function () {
  const today = new Date().toISOString().slice(0, 10);
  if (!this.activeDays.includes(today)) this.activeDays.push(today);
};

export default mongoose.model("User", userSchema);
