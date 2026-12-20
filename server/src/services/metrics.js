import { dayOf, daysBetween } from "./day.js";

// Score calculations shared by the student dashboard and the recruiter, college and mentor
// portals, so every side always sees the same numbers.

const clamp = (n) => Math.min(100, Math.max(0, n || 0));
// Activities without a score were graded by sample AI results, so they don't count
const avg = (list) => {
  const scored = list.filter((a) => Number.isFinite(a.score));
  return scored.length ? Math.round(scored.reduce((s, a) => s + clamp(a.score), 0) / scored.length) : 0;
};

export function computeMetrics(u) {
  const acts = u.activities || [];
  const byKind = (k) => acts.filter((a) => a.kind === k);

  const stages = u.roadmap?.stages || [];
  const topics = stages.flatMap((s) => s.topics);
  const roadmapProgress = topics.length ? Math.round((topics.filter((t) => t.done).length / topics.length) * 100) : 0;

  const coding = byKind("coding");
  const mcq = byKind("mcq");
  const interviews = byKind("interview");
  // Communication = how the student speaks: solo speeches, group discussions and mock interviews
  const communication = acts.filter((a) => ["speech", "gd", "interview"].includes(a.kind));

  // Portfolio: completed (verified) projects count most; projects with saved evidence count a little
  const vault = u.skillVault || [];
  const projectIds = (status) => new Set(vault.filter((e) => e.status === status).map((e) => String(e.project)));
  const verifiedProjects = projectIds("verified");
  const evidenceProjects = [...projectIds("evidence")].filter((id) => !verifiedProjects.has(id));

  const metrics = {
    skillReadiness: u.skillGap?._mock ? 0 : clamp(u.skillGap?.readiness),
    codingScore: avg(coding),
    assessmentScore: avg(mcq),
    interviewReadiness: avg(interviews),
    resumeScore: u.resumeAts?.score ?? 0,
    communicationScore: avg(communication.filter((a) => Number.isFinite(a.score)).slice(-10)),
    portfolioScore: Math.min(100, verifiedProjects.size * 40 + evidenceProjects.length * 15),
    roadmapProgress,
  };
  // Weighted employability index, same idea as the "Recruiter Readiness Score"
  const employability = Math.round(
    metrics.skillReadiness * 0.15 +
      metrics.codingScore * 0.15 +
      metrics.assessmentScore * 0.1 +
      metrics.interviewReadiness * 0.1 +
      metrics.resumeScore * 0.15 +
      metrics.communicationScore * 0.1 +
      metrics.portfolioScore * 0.1 +
      roadmapProgress * 0.15
  );

  return {
    metrics,
    employability,
    stages,
    roadmapProgress,
    coding,
    mcq,
    interviews,
    solved: coding.filter((a) => a.detail?.status === "correct").length,
    verifiedProjects: verifiedProjects.size,
  };
}

// Everything a recruiter sees about a student, without private account fields
export function candidateSummary(u) {
  const { metrics, employability, solved, verifiedProjects } = computeMetrics(u);
  const verifiedSkills = [...new Set((u.skillVault || []).filter((e) => e.status === "verified").map((e) => e.skill))];
  const verifiedProject = (u.skillVault || []).find((e) => e.status === "verified")?.projectTitle;
  const resume = u.resume || {};
  const skills = [...new Set([...verifiedSkills, ...(resume.skills || []), ...(u.skillGap?.strongSkills || [])])];
  return {
    id: String(u._id),
    name: resume.personal?.name || u.name,
    email: u.email,
    targetRole: u.targetRole || "Not set",
    level: u.level,
    college: resume.education?.[0]?.school || "Not specified",
    skills,
    skillsVerified: verifiedSkills,
    verifiedProjects,
    topProject: verifiedProject || resume.projects?.[0]?.name || null,
    metrics,
    employability,
    solved,
    lastActive: u.activeDays?.at(-1) || null,
  };
}

// How well a candidate fits a job: required-skill overlap plus overall readiness
export function roleMatch(candidate, job) {
  if (!job) return candidate.employability;
  const have = new Set(candidate.skills.map((s) => s.toLowerCase()));
  const req = job.skills || [];
  const skillPct = req.length ? (req.filter((s) => have.has(s.toLowerCase())).length / req.length) * 100 : 50;
  const roleBonus = candidate.targetRole.toLowerCase() === (job.role || "").toLowerCase() ? 10 : 0;
  return Math.min(100, Math.round(skillPct * 0.6 + candidate.employability * 0.3 + roleBonus));
}

// ---- Progress views for colleges and mentors --------------------------------------

export const daysSince = (isoDay, now = Date.now()) => (isoDay ? Math.max(0, daysBetween(isoDay, dayOf(new Date(now)))) : null);

export const RISK_RULES = { inactiveDays: 14, lowEmployability: 40, lowAts: 50 };

// Why a student might need a nudge from their placement cell or mentor
export function riskFlags(summary, now = Date.now()) {
  const flags = [];
  const idle = daysSince(summary.lastActive, now);
  if (idle === null) flags.push("Never active");
  else if (idle >= RISK_RULES.inactiveDays) flags.push(`Inactive for ${idle} days`);
  if (summary.employability < RISK_RULES.lowEmployability) flags.push(`Employability ${summary.employability}`);
  if (summary.metrics.resumeScore < RISK_RULES.lowAts) flags.push(summary.metrics.resumeScore ? `ATS score ${summary.metrics.resumeScore}` : "No ATS check yet");
  if (!summary.metrics.roadmapProgress) flags.push("Roadmap not started");
  return flags;
}

// Per-stage roadmap progress, without lesson bodies or resources
export function roadmapStages(u) {
  return (u.roadmap?.stages || []).map((s) => {
    const done = s.topics.filter((t) => t.done).length;
    return { title: s.title, level: s.level, done, total: s.topics.length, progress: s.topics.length ? Math.round((done / s.topics.length) * 100) : 0 };
  });
}

// Further along the funnel wins; "rejected" only counts when nothing else is open
export const PLACEMENT_RANK = { hired: 4, interview: 3, shortlisted: 2, new: 1, rejected: 0 };
export function bestPlacement(pipes) {
  let best = null;
  for (const p of pipes) if (!best || PLACEMENT_RANK[p.status] > PLACEMENT_RANK[best]) best = p.status;
  return best === "new" ? null : best;
}

const MODULES = [
  ["skillReadiness", "Skill readiness"],
  ["roadmapProgress", "Roadmap"],
  ["codingScore", "Coding"],
  ["assessmentScore", "Assessments"],
  ["interviewReadiness", "Mock interviews"],
  ["resumeScore", "ATS resume"],
  ["communicationScore", "Communication"],
  ["portfolioScore", "Portfolio"],
];

// Cohort-level numbers for a college dashboard. `students` are candidateSummary() results.
export function cohortStats(students, now = Date.now()) {
  const n = students.length || 1;
  const mean = (f) => Math.round(students.reduce((s, c) => s + f(c), 0) / n);
  const bands = [
    ["80-100", 80, 101],
    ["60-79", 60, 80],
    ["40-59", 40, 60],
    ["0-39", 0, 40],
  ].map(([label, lo, hi]) => ({ label, count: students.filter((c) => c.employability >= lo && c.employability < hi).length }));
  return {
    totals: {
      students: students.length,
      avgEmployability: mean((c) => c.employability),
      active7: students.filter((c) => (daysSince(c.lastActive, now) ?? Infinity) < 7).length,
      atRisk: students.filter((c) => riskFlags(c, now).length >= 2).length,
    },
    averages: {
      ats: mean((c) => c.metrics.resumeScore),
      communication: mean((c) => c.metrics.communicationScore),
      roadmap: mean((c) => c.metrics.roadmapProgress),
      employability: mean((c) => c.employability),
    },
    modules: MODULES.map(([key, label]) => ({ key, label, average: mean((c) => c.metrics[key]) })),
    readinessBands: bands,
  };
}
