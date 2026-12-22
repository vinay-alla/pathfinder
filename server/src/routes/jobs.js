import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRole } from "../middleware/auth.js";
import Application from "../models/Application.js";
import Job from "../models/Job.js";
import Pipeline from "../models/Pipeline.js";
import User from "../models/User.js";
import { sameWorld } from "../services/demo.js";
import { jobMatch, normSkill } from "../services/matching.js";
import { candidateSummary } from "../services/metrics.js";
import ExternalJob from "../models/ExternalJob.js";
import { enabledFeeds, marketFilter, marketJobs, marketStatus, publicMarketJob } from "../services/jobFeeds/index.js";
import { notifyUser } from "../realtime.js";

// The student's side of hiring: browse openings, see the fit, apply and follow the result.
const router = Router();
router.use(requireAuth, requireRole("student"));

const PAGE = 20;
const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Open jobs from active recruiters in the same world (demo or real)
export async function openJobs(user, extra = {}) {
  const recruiters = await User.find({ role: { $in: ["recruiter", "admin"] }, disabled: { $ne: true }, ...sameWorld(user) }).select("name company").lean();
  const byId = new Map(recruiters.map((r) => [String(r._id), r]));
  const jobs = await Job.find({ recruiter: { $in: [...byId.keys()] }, closedAt: null, ...extra }).sort({ createdAt: -1 }).limit(300).lean();
  return jobs.map((j) => ({ ...j, company: byId.get(String(j.recruiter))?.company || "A recruiter" }));
}

const publicJob = (j, match) => ({
  id: String(j._id),
  title: j.title,
  company: j.company,
  role: j.role,
  type: j.type || "",
  pay: j.pay || "",
  location: j.location,
  description: j.description || "",
  skills: j.skills,
  postedAt: j.createdAt,
  match,
});

router.get("/", async (req, res) => {
  const me = candidateSummary(req.user);
  // "" = everything, "platform", "market" (every live source) or one source
  const source = text(req.query.source, 20);
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const [jobs, mine, live, market] = await Promise.all([
    source && source !== "platform" ? [] : openJobs(req.user),
    Application.find({ student: req.user._id }).select("job").lean(),
    source === "platform" ? [] : marketJobs(),
    marketStatus(),
  ]);
  const applied = new Set(mine.map((a) => String(a.job)));
  const wanted = marketFilter(req.query);
  // Rank first, then write out only the page that's asked for
  const list = [
    ...jobs.filter((j) => wanted({ ...j, postedAt: j.createdAt })).map((j) => ({ j, at: +j.createdAt, match: jobMatch(me, j), own: true })),
    ...live.filter((j) => (!source || source === "market" || j.source === source) && wanted(j)).map((j) => ({ j, at: +j.postedAt, match: jobMatch(me, j) })),
  ];
  list.sort(req.query.sort === "new" ? (a, b) => b.at - a.at : (a, b) => b.match.score - a.match.score || b.at - a.at);
  const shown = list
    .slice((page - 1) * PAGE, page * PAGE)
    .map(({ j, match, own }) => (own ? { ...publicJob(j, match), source: "platform", applied: applied.has(String(j._id)) } : { ...publicMarketJob(j), match }));
  res.json({ market, total: list.length, page, pages: Math.max(1, Math.ceil(list.length / PAGE)), jobs: shown, skillsKnown: me.skills.length });
});

router.get("/applications", async (req, res) => {
  const [apps, pipes] = await Promise.all([
    Application.find({ student: req.user._id }).sort({ createdAt: -1 }).populate("job").populate("recruiter", "name company").lean(),
    Pipeline.find({ candidate: req.user._id }).lean(),
  ]);
  const byRecruiter = new Map(pipes.map((p) => [String(p.recruiter), p]));
  res.json({
    applications: apps
      .filter((a) => a.job && a.recruiter)
      .map((a) => {
        const pipe = byRecruiter.get(String(a.recruiter._id));
        const stage = !pipe || pipe.status === "new" ? "applied" : pipe.status;
        return {
          jobId: String(a.job._id),
          title: a.job.title,
          company: a.recruiter.company || "A recruiter",
          location: a.job.location,
          closed: !!a.job.closedAt,
          note: a.note,
          appliedAt: a.createdAt,
          stage,
          stageAt: stage === "applied" ? a.createdAt : pipe.statusChangedAt,
          interviewAt: stage === "interview" ? pipe.interviewAt : null,
          interviewMode: stage === "interview" ? pipe.interviewMode : "",
        };
      }),
  });
});

async function findOpen(req, res) {
  const job = mongoose.isValidObjectId(req.params.id) ? (await openJobs(req.user, { _id: req.params.id }))[0] : null;
  if (!job) res.status(404).json({ error: "This job is no longer open" });
  return job;
}

router.post("/:id/apply", async (req, res) => {
  const job = await findOpen(req, res);
  if (!job) return;
  if (req.user.toPublic().needsEmailVerification) return res.status(403).json({ error: "Confirm your email address first. You can resend the link from the bar at the top." });
  if (!req.user.resume?.personal?.name) return res.status(400).json({ error: "Add your resume first, so the recruiter has something to read.", needsResume: true });
  if ((await Application.countDocuments({ student: req.user._id, createdAt: { $gt: new Date(Date.now() - 864e5) } })) >= 30)
    return res.status(429).json({ error: "You can apply to up to 30 jobs a day" });
  try {
    await Application.create({ job: job._id, recruiter: job.recruiter, student: req.user._id, note: text(req.body?.note, 1000) });
  } catch (e) {
    if (e.code === 11000) return res.status(409).json({ error: "You've already applied to this job" });
    throw e;
  }
  notifyUser(job.recruiter, "notification");
  notifyUser(job.recruiter, "pipeline");
  notifyUser(req.user._id, "applications");
  res.status(201).json({ ok: true });
});

// Withdrawing also takes back the recruiter's access, unless the student is visible to every recruiter
router.delete("/:id/apply", async (req, res) => {
  const gone = mongoose.isValidObjectId(req.params.id) ? await Application.findOneAndDelete({ job: req.params.id, student: req.user._id }) : null;
  if (gone) {
    notifyUser(gone.recruiter, "notification");
    notifyUser(gone.recruiter, "pipeline");
    notifyUser(req.user._id, "applications");
  }
  res.json({ ok: true });
});

// Turn what a job asks for into lessons on the roadmap
router.post("/:id/roadmap", async (req, res) => {
  const live = mongoose.isValidObjectId(req.params.id) && (await ExternalJob.findOne({ _id: req.params.id, source: { $in: enabledFeeds().map((f) => f.id) } }).lean());
  const job = live || (await findOpen(req, res));
  if (!job) return;
  const { missing } = jobMatch(candidateSummary(req.user), job);
  const stages = req.user.roadmap?.stages || [];
  const planned = new Set(stages.flatMap((s) => s.topics.map((t) => normSkill(t.title))));
  const add = missing.filter((s) => !planned.has(normSkill(s)));
  if (!add.length) return res.status(409).json({ error: missing.length ? "These skills are already on your roadmap" : "You already list every skill this job asks for" });
  req.user.roadmap = {
    generatedAt: req.user.roadmap?.generatedAt || new Date(),
    stages: [
      ...stages,
      {
        title: `Skills for ${job.title}`.slice(0, 120),
        description: `What ${job.company} asks for that isn't on your profile yet.`,
        level: "Intermediate",
        hours: add.length * 6,
        topics: add.map((title) => ({ title, resources: [] })),
      },
    ],
  };
  req.user.markModified("roadmap");
  await req.user.save();
  res.status(201).json({ added: add, stage: req.user.roadmap.stages.length - 1 });
});

export default router;
