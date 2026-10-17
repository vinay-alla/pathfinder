// Score calculations shared by the student dashboard and the recruiter portal,
// so both sides always see the same numbers.

const avg = (list) => (list.length ? Math.round(list.reduce((s, a) => s + (a.score || 0), 0) / list.length) : 0);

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
    skillReadiness: u.skillGap?.readiness ?? 0,
    codingScore: avg(coding),
    assessmentScore: avg(mcq),
    interviewReadiness: avg(interviews),
    resumeScore: u.resumeAts?.score ?? 0,
    communicationScore: avg(communication.slice(-10)),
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
