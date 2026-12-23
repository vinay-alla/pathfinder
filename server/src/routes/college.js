import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth, requireRole } from "../middleware/auth.js";
import User from "../models/User.js";
import Pipeline, { STATUSES } from "../models/Pipeline.js";
import { sameWorld } from "../services/demo.js";
import { bestPlacement, candidateSummary, cohortStats, riskFlags, roadmapStages } from "../services/metrics.js";
import { listTurn } from "../middleware/limited.js";

// Placement-cell portal. A college account sees only students who linked themselves to it
// (that link is the student's consent), and only once an admin has verified the account.
// Recruiters' private notes and recruiter-only fields never leave the recruiter routes.
const router = Router();
router.use(requireAuth, requireRole("college"));

const institution = (u) => ({ name: u.company || u.name, verified: !!u.verified });

function requireVerified(req, res, next) {
  if (req.user.verified) return next();
  res.status(403).json({ error: "Your college account is waiting for admin verification", institution: institution(req.user) });
}

async function loadCohort(college) {
  const students = await User.find({ role: "student", college: college._id, disabled: { $ne: true }, ...sameWorld(college) }).select("email card collegeLinkedAt").lean();
  const pipes = await Pipeline.find({ candidate: { $in: students.map((s) => s._id) } }).select("candidate status");
  const byStudent = new Map();
  for (const p of pipes) {
    const k = String(p.candidate);
    if (!byStudent.has(k)) byStudent.set(k, []);
    byStudent.get(k).push(p);
  }
  return students.map((u) => {
    const c = { ...u.card, id: String(u._id), email: u.email }; // the stored candidateSummary()
    const mine = byStudent.get(c.id) || [];
    return {
      id: c.id,
      name: c.name,
      email: c.email,
      targetRole: c.targetRole,
      level: c.level,
      metrics: c.metrics,
      employability: c.employability,
      lastActive: c.lastActive,
      linkedAt: u.collegeLinkedAt || null,
      risks: riskFlags(c),
      placement: bestPlacement(mine),
      pipelineCount: mine.filter((p) => p.status !== "new").length,
      _pipes: mine,
    };
  });
}

const strip = ({ _pipes, ...c }) => c;

router.get("/overview", requireVerified, listTurn, async (req, res) => {
  const cohort = await loadCohort(req.user);
  const stats = cohortStats(cohort);
  const allPipes = cohort.flatMap((c) => c._pipes);
  const count = (s) => allPipes.filter((p) => p.status === s).length;
  const byRole = new Map();
  for (const { targetRole: r } of cohort) if (r !== "Not set") byRole.set(r, (byRole.get(r) || 0) + 1);
  const studentsAt = (s) => cohort.filter((c) => c.placement === s).length;

  res.json({
    institution: institution(req.user),
    ...stats,
    targetRoles: [...byRole].map(([role, count]) => ({ role, count })).sort((a, b) => b.count - a.count),
    placements: {
      // Pipeline entries across all recruiters, and distinct students by their furthest stage
      entries: STATUSES.filter((s) => s !== "new").map((s) => ({ status: s, count: count(s) })),
      students: { shortlisted: studentsAt("shortlisted"), interview: studentsAt("interview"), hired: studentsAt("hired") },
      placementRate: cohort.length ? Math.round((studentsAt("hired") / cohort.length) * 100) : 0,
    },
    atRisk: cohort
      .filter((c) => c.risks.length >= 2)
      .sort((a, b) => b.risks.length - a.risks.length || a.employability - b.employability)
      .slice(0, 8)
      .map(strip),
    top: [...cohort].sort((a, b) => b.employability - a.employability).slice(0, 5).map(strip),
  });
});

router.get("/students", requireVerified, listTurn, async (req, res) => {
  const { q = "", filter = "" } = req.query;
  let list = await loadCohort(req.user);
  const needle = String(q).trim().toLowerCase();
  if (needle) list = list.filter((c) => c.name.toLowerCase().includes(needle) || c.targetRole.toLowerCase().includes(needle));
  if (filter === "at-risk") list = list.filter((c) => c.risks.length >= 2);
  else if (["shortlisted", "interview", "hired"].includes(filter)) list = list.filter((c) => c.placement === filter);
  list.sort((a, b) => b.employability - a.employability);
  res.json({ students: list.map(strip) });
});

async function findStudent(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Student not found" }), null;
  const u = await User.findOne({ _id: req.params.id, role: "student", college: req.user._id, ...sameWorld(req.user) }).select("-passwordHash");
  if (!u) res.status(404).json({ error: "Student not found" });
  return u;
}

router.get("/students/:id", requireVerified, async (req, res) => {
  const u = await findStudent(req, res);
  if (!u) return;
  const c = candidateSummary(u);
  const pipes = await Pipeline.find({ candidate: u._id, status: { $ne: "new" } }).populate("recruiter", "company name");
  res.json({
    student: {
      id: c.id,
      name: c.name,
      email: c.email,
      targetRole: c.targetRole,
      level: c.level,
      metrics: c.metrics,
      employability: c.employability,
      lastActive: c.lastActive,
      skills: c.skills,
      skillsVerified: c.skillsVerified,
      verifiedProjects: c.verifiedProjects,
      risks: riskFlags(c),
      roadmap: roadmapStages(u),
      recent: (u.activities || []).slice(-10).reverse().map((a) => ({ kind: a.kind, title: a.title, score: a.score, at: a.createdAt })),
      // Company and stage only: recruiters' notes stay private to them
      placements: pipes.map((p) => ({ company: p.recruiter?.company || "A recruiter", status: p.status, at: p.statusChangedAt || p.updatedAt })),
    },
  });
});

// A placement cell can remove a student who linked to the wrong college
router.delete("/students/:id", requireVerified, async (req, res) => {
  const u = await findStudent(req, res);
  if (!u) return;
  u.college = null;
  u.collegeLinkedAt = undefined;
  await u.save();
  res.json({ ok: true });
});

export default router;
