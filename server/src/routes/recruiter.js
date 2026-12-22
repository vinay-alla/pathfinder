import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRole } from "../middleware/auth.js";
import User from "../models/User.js";
import Application from "../models/Application.js";
import Job from "../models/Job.js";
import Pipeline, { STATUSES } from "../models/Pipeline.js";
import { countMatching, matchExpression, rankedPage, textFilter } from "../services/candidates.js";
import { candidateSummary } from "../services/metrics.js";
import { isDemo, sameWorld } from "../services/demo.js";
import { recruiterProfiles } from "../services/profiles.js";
import { mailEnabled } from "../services/mailer.js";
import { notifyRole, notifyUser } from "../realtime.js";

const router = Router();
router.use(requireAuth, requireRole("recruiter", "admin"));

// Students this recruiter may see: opted in or applied to them, not suspended, and never across the demo/real divide
async function visibleTo(recruiter) {
  const applicants = await Application.distinct("student", { recruiter: recruiter._id });
  return {
    role: "student",
    $or: [{ openToRecruiters: true }, { _id: { $in: applicants } }], // applying shares the profile with that recruiter only
    disabled: { $ne: true },
    ...(mailEnabled() && !isDemo(recruiter) && { emailVerified: true }),
    ...sameWorld(recruiter),
  };
}
const str = (v) => (typeof v === "string" ? v : "");

/** This recruiter's own records: hiring stages and applications, by student */
async function myRecords(recruiter) {
  const [pipes, apps] = await Promise.all([
    Pipeline.find({ recruiter: recruiter._id }).lean(),
    Application.find({ recruiter: recruiter._id }).populate("job", "title").sort({ createdAt: -1 }).lean(),
  ]);
  const applied = new Map();
  for (const a of apps) if (a.job) applied.set(String(a.student), [...(applied.get(String(a.student)) || []), { jobId: String(a.job._id), title: a.job.title, note: a.note, at: a.createdAt }]);
  return { pipes: new Map(pipes.map((p) => [String(p.candidate), p])), applied };
}

function withRecords(u, { pipes, applied }) {
  const id = String(u._id);
  const p = pipes.get(id);
  const { v: _v, skillKeys: _keys, ...card } = u.card;
  return {
    id,
    email: u.email,
    ...card,
    profiles: recruiterProfiles(u),
    roleMatch: u.roleMatch ?? card.employability,
    status: p?.status || "new",
    interviewAt: p?.interviewAt || null,
    interviewMode: p?.interviewMode || "",
    notes: p?.notes || "",
    applications: applied.get(id) || [],
  };
}

const oids = (ids) => ids.map((id) => new mongoose.Types.ObjectId(String(id)));
const idsWhere = (map, test) => oids([...map].filter(([, v]) => test(v)).map(([id]) => id));
const statusFilter = (status, { pipes }) => (status === "new" ? { _id: { $nin: idsWhere(pipes, (p) => p.status !== "new") } } : { _id: { $in: idsWhere(pipes, (p) => p.status === status) } });

async function findJob(recruiterId, jobId) {
  if (!str(jobId) || !mongoose.isValidObjectId(jobId)) return null;
  return Job.findOne({ _id: jobId, recruiter: recruiterId });
}

// ---- Candidates -----------------------------------------------------------
const CANDIDATE_PAGE = 24;
const STRONG_ON_BOARD = 100;

router.get("/candidates", async (req, res) => {
  // A repeated parameter (?q=a&q=b) arrives as a list, so only accept plain text
  const [q, status, college, skill, sort, jobId, applied] = ["q", "status", "college", "skill", "sort", "jobId", "applied"].map((k) => str(req.query[k]));
  const job = await findJob(req.user._id, jobId);
  const [visible, mine] = await Promise.all([visibleTo(req.user), myRecords(req.user)]);
  const and = [visible, textFilter({ q, college, skill })];
  if (status) and.push(statusFilter(status, mine));
  if (applied) and.push({ _id: { $in: idsWhere(mine.applied, (list) => list.some((a) => !job || a.jobId === String(job._id))) } });
  const match = { $and: and };

  const page = Math.min(10_000, Math.max(1, parseInt(req.query.page, 10) || 1));
  const skip = (page - 1) * CANDIDATE_PAGE;
  const [total, rows, colleges, recommended] = await Promise.all([
    User.countDocuments(match),
    rankedPage(match, { job, sort, skip, limit: CANDIDATE_PAGE }),
    User.distinct("card.college", visible),
    job ? countMatching({ $and: [visible, { _id: { $nin: idsWhere(mine.pipes, (p) => p.status === "rejected") } }] }, job, 70) : null,
  ]);
  res.json({
    total,
    page,
    pages: Math.max(1, Math.ceil(total / CANDIDATE_PAGE)),
    candidates: rows.map((u, i) => ({ ...withRecords(u, mine), rank: skip + i + 1 })),
    colleges: colleges.sort(),
    recommended,
  });
});

router.get("/candidates/:id", async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Candidate not found" });
  const u = await User.findOne({ _id: req.params.id, ...(await visibleTo(req.user)) }).select("-passwordHash");
  if (!u) return res.status(404).json({ error: "Candidate not found" });
  const [p, apps] = await Promise.all([
    Pipeline.findOne({ recruiter: req.user._id, candidate: u._id }),
    Application.find({ recruiter: req.user._id, student: u._id }).populate("job", "title").sort({ createdAt: -1 }).lean(),
  ]);
  res.json({
    candidate: {
      ...candidateSummary(u),
      profiles: recruiterProfiles(u),
      resume: u.resume || null,
      ats: u.resumeAts ? { score: u.resumeAts.score, breakdown: u.resumeAts.breakdown, role: u.resumeAts.role } : null,
      skillGap: u.skillGap ? { readiness: u.skillGap.readiness, missingSkills: u.skillGap.missingSkills, summary: u.skillGap.summary } : null,
      // Project evidence behind each claimed skill, so recruiters can open the repo
      vault: (u.skillVault || []).map((e) => ({
        skill: e.skill,
        projectTitle: e.projectTitle,
        status: e.status,
        repoUrl: e.repoUrl,
        demoUrl: e.demoUrl,
        milestonesDone: e.milestonesDone,
        milestonesTotal: e.milestonesTotal,
      })),
      recent: (u.activities || []).slice(-10).reverse().map((a) => ({ kind: a.kind, title: a.title, score: a.score, at: a.createdAt })),
    },
    applications: apps.filter((a) => a.job).map((a) => ({ title: a.job.title, note: a.note, at: a.createdAt })),
    pipeline: p || { status: "new", history: [] },
  });
});

// ---- Pipeline ----------------------------------------------------------------
router.get("/pipeline", async (req, res) => {
  const [visible, mine] = await Promise.all([visibleTo(req.user), myRecords(req.user)]);
  // "New" lists only applicants and the strongest matches, so the board stays usable
  const started = oids([...new Set([...mine.applied.keys(), ...idsWhere(mine.pipes, (p) => p.status !== "new").map(String)])]);
  const [known, strong] = await Promise.all([
    rankedPage({ $and: [visible, { _id: { $in: started } }] }, { limit: 2000 }),
    rankedPage({ $and: [visible, { _id: { $nin: started }, "card.employability": { $gte: 60 } }] }, { limit: STRONG_ON_BOARD }),
  ]);
  const board = Object.fromEntries(STATUSES.map((s) => [s, []]));
  for (const u of [...known, ...strong]) {
    const c = withRecords(u, mine);
    board[c.status].push(c);
  }
  for (const s of STATUSES) board[s].sort((a, b) => b.employability - a.employability);
  res.json({ board, statuses: STATUSES });
});

router.patch("/pipeline/:candidateId", async (req, res) => {
  const { candidateId } = req.params;
  if (!mongoose.isValidObjectId(candidateId) || !(await User.exists({ _id: candidateId, ...(await visibleTo(req.user)) })))
    return res.status(404).json({ error: "Candidate not found" });

  const { status, notes, interviewAt, interviewMode } = req.body || {};
  if (status && !STATUSES.includes(status)) return res.status(400).json({ error: "Unknown status" });
  if (interviewAt && Number.isNaN(new Date(interviewAt).getTime())) return res.status(400).json({ error: "Pick a valid interview date and time" });
  if (status === "interview" && !interviewAt) return res.status(400).json({ error: "Pick an interview date and time" });

  let p = await Pipeline.findOne({ recruiter: req.user._id, candidate: candidateId });
  if (!p) p = new Pipeline({ recruiter: req.user._id, candidate: candidateId, history: [{ status: "new" }] });
  let studentSees = false;
  if (status && status !== p.status) {
    studentSees = true;
    p.status = status;
    p.history.push({ status });
    p.statusChangedAt = new Date();
  }
  if (notes !== undefined) p.notes = String(notes).slice(0, 2000);
  if (interviewAt !== undefined) {
    const next = interviewAt ? new Date(interviewAt) : null;
    if (String(next) !== String(p.interviewAt || null)) {
      studentSees = true;
      p.statusChangedAt = new Date();
    }
    p.interviewAt = next;
  }
  if (interviewMode !== undefined) p.interviewMode = String(interviewMode).slice(0, 20);
  // Notes are private, so editing them tells the student nothing
  await p.save();
  notifyRole(req.user.role, req.user._id, "pipeline");
  if (studentSees && p.status !== "new") notifyUser(candidateId, "notification");
  if (studentSees) notifyUser(candidateId, "applications");
  res.json({ pipeline: p });
});

// ---- Jobs --------------------------------------------------------------------
router.get("/jobs", async (req, res) => {
  const [jobs, counts] = await Promise.all([
    Job.find({ recruiter: req.user._id }).sort({ createdAt: -1 }).lean(),
    Application.aggregate([{ $match: { recruiter: req.user._id } }, { $group: { _id: "$job", n: { $sum: 1 } } }]),
  ]);
  const byJob = new Map(counts.map((c) => [String(c._id), c.n]));
  res.json({ jobs: jobs.map((j) => ({ ...j, applicants: byJob.get(String(j._id)) || 0 })) });
});

const JOB_TYPES = ["Full-time", "Internship", "Part-time"];

router.post("/jobs", async (req, res) => {
  const { title, role = "", skills = [], location = "", type = "", pay = "", description = "" } = req.body || {};
  if (!str(title).trim()) return res.status(400).json({ error: "Job title is required" });
  const job = await Job.create({
    recruiter: req.user._id,
    title: title.trim().slice(0, 120),
    role: String(role).slice(0, 80),
    skills: (Array.isArray(skills) ? skills : String(skills).split(","))
      .map((s) => String(s).trim().slice(0, 40))
      .filter(Boolean)
      .slice(0, 20),
    location: str(location).slice(0, 80),
    type: JOB_TYPES.includes(type) ? type : "",
    pay: str(pay).slice(0, 60),
    description: str(description).slice(0, 4000),
  });
  res.status(201).json({ job });
});

// Closing hides a job from students but keeps its applicants
router.patch("/jobs/:id", async (req, res) => {
  const job = await findJob(req.user._id, req.params.id);
  if (!job) return res.status(404).json({ error: "Job not found" });
  if (typeof req.body?.closed !== "boolean") return res.status(400).json({ error: "Nothing to change" });
  job.closedAt = req.body.closed ? new Date() : null;
  await job.save();
  for (const id of await Application.distinct("student", { job: job._id })) notifyUser(id, "applications");
  res.json({ job });
});

router.delete("/jobs/:id", async (req, res) => {
  const job = await findJob(req.user._id, req.params.id);
  if (job) await Promise.all([job.deleteOne(), Application.deleteMany({ job: job._id })]);
  res.json({ ok: true });
});

// ---- Analytics -----------------------------------------------------------------
router.get("/analytics", async (req, res) => {
  const job = await findJob(req.user._id, req.query.jobId);
  const [visible, { pipes }] = await Promise.all([visibleTo(req.user), myRecords(req.user)]);
  // Only the few numbers the charts need, for everyone
  const rows = await User.aggregate([
    { $match: visible },
    { $project: { roleMatch: matchExpression(job), "card.employability": 1, "card.metrics": 1, "card.skills": 1, "card.college": 1 } },
  ]);
  const pool = rows.map((u) => ({ ...u.card, roleMatch: u.roleMatch, status: pipes.get(String(u._id))?.status || "new" }));
  const n = pool.length || 1;
  const mean = (f) => Math.round(pool.reduce((s, c) => s + f(c), 0) / n);
  const count = (s) => pool.filter((c) => c.status === s).length;

  const decided = count("hired") + count("rejected");
  const skillCounts = {};
  for (const c of pool) for (const s of c.skills) skillCounts[s] = (skillCounts[s] || 0) + 1;
  const collegeCounts = {};
  for (const c of pool) collegeCounts[c.college] = (collegeCounts[c.college] || 0) + 1;
  const bands = [
    ["80-100", 80, 101],
    ["60-79", 60, 80],
    ["40-59", 40, 60],
    ["0-39", 0, 40],
  ].map(([label, lo, hi]) => ({ label, count: pool.filter((c) => c.employability >= lo && c.employability < hi).length }));

  res.json({
    totals: {
      talent: pool.length,
      strongMatches: pool.filter((c) => c.roleMatch >= 70).length,
      hireRate: decided ? Math.round((count("hired") / decided) * 100) : 0,
      avgRoleMatch: mean((c) => c.roleMatch),
    },
    averages: {
      ats: mean((c) => c.metrics.resumeScore),
      coding: mean((c) => c.metrics.codingScore),
      communication: mean((c) => c.metrics.communicationScore),
      employability: mean((c) => c.employability),
    },
    funnel: STATUSES.map((s) => ({ status: s, count: count(s) })),
    topSkills: Object.entries(skillCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([skill, count]) => ({ skill, count })),
    colleges: Object.entries(collegeCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([college, count]) => ({ college, count })),
    scoreBands: bands,
  });
});

export default router;
