// How well a student fits a job, and what's missing.

// "React.js", "react" and "ReactJS" are the same skill
export const normSkill = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9+#]+/g, "")
    .replace(/(?<=[a-z]{3})js$/, "");

export function skillMatch(skills, required = []) {
  const have = new Set(skills.map(normSkill));
  const missing = required.filter((s) => !have.has(normSkill(s)));
  const matched = required.filter((s) => have.has(normSkill(s)));
  return { matched, missing, percent: required.length ? Math.round((matched.length / required.length) * 100) : 50 };
}

/** @param candidate a candidateSummary() result */
export function jobMatch(candidate, job) {
  const { matched, missing, percent } = skillMatch(candidate.skills, job.skills);
  const roleBonus = job.role && candidate.targetRole.toLowerCase() === job.role.toLowerCase() ? 10 : 0;
  return { score: Math.min(100, Math.round(percent * 0.6 + candidate.employability * 0.3 + roleBonus)), matched, missing };
}
