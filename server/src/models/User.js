import mongoose from "mongoose";
import Activity from "./Activity.js";
import { dayOf } from "../services/day.js";
import { isDemo } from "../services/demo.js";
import { forgetTalent } from "./TalentStats.js";
import { bump } from "../services/cache.js";
import { cardOf } from "../services/candidates.js";
import { mailEnabled } from "../services/mailer.js";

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
    emailVerified: { type: Boolean, default: false }, // proven by Google, Apple, GitHub or an emailed link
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
    verifiedAt: Date,
    // Students: the college placement cell they chose to share progress with (their consent)
    college: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null, index: true },
    collegeLinkedAt: Date,
    // Live job alerts: the latest one (at most one a day), and whether the student turned them off
    jobAlert: { day: String, at: Date, count: Number, title: String, company: String, source: String, score: Number },
    jobAlertsOff: { type: Boolean, default: false },
    notificationsSeenAt: { type: Date, default: () => new Date(0) },
    // Password reset: only a SHA-256 of the emailed token is stored
    resetTokenHash: { type: String, index: true, sparse: true },
    resetTokenExpires: Date,
    verifyTokenHash: { type: String, index: true, sparse: true },
    verifyTokenExpires: Date,
    verifySentAt: Date,

    // Public profiles the student linked, by site (services/profiles.js)
    codingProfiles: mongoose.Schema.Types.Mixed,

    // What recruiters' lists rank and filter on, rebuilt on every save (services/candidates.js)
    card: mongoose.Schema.Types.Mixed,

    // AI outputs
    skillGap: mongoose.Schema.Types.Mixed,
    roadmap: { stages: [stageSchema], generatedAt: Date },
    resume: mongoose.Schema.Types.Mixed, // see services/ats.js for the shape
    resumeAts: mongoose.Schema.Types.Mixed, // last ATS report
    dsa: { type: mongoose.Schema.Types.Mixed, default: {} }, // { [problemId]: { status, bookmarked, notes, updatedAt, solvedAt } }
    targetDate: String, // YYYY-MM-DD the student wants to be ready by
    dailyPlan: mongoose.Schema.Types.Mixed, // { day, tasks }, see services/plan.js
    snapshots: [{ _id: false, day: String, score: Number }], // employability, at most one a day
    languageStudio: mongoose.Schema.Types.Mixed, // { last, scores: { [lang]: { [phraseIndex]: best pronunciation score } } }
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
        checkedAt: Date, // when the repository was confirmed to be the student's own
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
  o.isDemo = isDemo(this);
  // Only ask for it when this server can actually send the email
  o.needsEmailVerification = mailEnabled() && !o.emailVerified && !o.isDemo;
  o.hasPassword = Boolean(o.passwordHash);
  delete o.passwordHash;
  delete o.providers;
  delete o.tokenVersion;
  delete o.dailyPlan;
  delete o.snapshots;
  delete o.jobAlert;
  delete o.card;
  delete o.codingProfiles; // GET /api/profiles
  delete o.resetTokenHash;
  delete o.resetTokenExpires;
  delete o.verifyTokenHash;
  delete o.verifyTokenExpires;
  delete o.verifySentAt;
  // Lesson bodies are large; the Learn API serves them one at a time
  for (const s of o.roadmap?.stages || []) for (const t of s.topics || []) delete t.lesson;
  return o;
};

userSchema.methods.markActive = function () {
  const today = dayOf();
  if (!this.activeDays.includes(today)) this.activeDays.push(today);
};

// Keep the user record small: past the limit, the oldest activity moves to its own collection.
// Archived first, so a failed save can at worst leave a duplicate, never lose an entry.
export const ACTIVITY_LIMIT = { value: 1000 };
userSchema.pre("save", async function () {
  const extra = (this.activities?.length || 0) - ACTIVITY_LIMIT.value;
  if (extra <= 0) return;
  const old = this.activities.slice(0, extra);
  await Activity.insertMany(old.map((a) => ({ user: this._id, activityId: a._id, kind: a.kind, title: a.title, score: a.score, detail: a.detail, createdAt: a.createdAt })));
  this.activities.splice(0, extra);
});

userSchema.pre("save", function () {
  if (this.role === "student") this.card = cardOf(this);
});
// Someone who hides, is suspended or leaves must drop out of recruiters' stored totals straight away
userSchema.pre("save", function () {
  this.$locals.left = !this.isNew && (this.isModified("role") || (this.isModified("openToRecruiters") && !this.openToRecruiters) || (this.isModified("disabled") && this.disabled));
});
userSchema.post("save", async function () {
  if (this.$locals.left) await forgetTalent(this);
  if (this.role !== "student") await bump("openings"); // a recruiter's name or suspension changes what students see
});
userSchema.post("deleteOne", { document: true, query: false }, async function () {
  await Promise.all([forgetTalent(this), bump("openings")]);
});
userSchema.index({ role: 1, openToRecruiters: 1, "card.employability": -1, _id: 1 });

export default mongoose.model("User", userSchema);
