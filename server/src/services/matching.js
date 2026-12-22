// How well a student fits a job, and what's missing.

// "React.js", "react" and "ReactJS" are the same skill
export function normSkill(s) {
  const raw = String(s || "");
  let key = known.get(raw);
  if (key === undefined) {
    key = raw.toLowerCase().replace(/[^a-z0-9+#]+/g, "").replace(/(?<=[a-z]{3})js$/, "");
    // Ranking jobs asks this thousands of times for the same few hundred names
    if (known.size >= 5000) known.clear();
    if (raw.length <= 60) known.set(raw, key);
  }
  return key;
}
const known = new Map();

export function skillMatch(skills, required = []) {
  const have = new Set(skills.map(normSkill));
  const matched = [], missing = [];
  for (const s of required) (have.has(normSkill(s)) ? matched : missing).push(s);
  return { matched, missing, percent: required.length ? Math.round((matched.length / required.length) * 100) : 50 };
}

/** @param candidate a candidateSummary() result */
export function jobMatch(candidate, job) {
  const { matched, missing, percent } = skillMatch(candidate.skills, job.skills);
  const roleBonus = job.role && candidate.targetRole.toLowerCase() === job.role.toLowerCase() ? 10 : 0;
  return { score: Math.min(100, Math.round(percent * 0.6 + candidate.employability * 0.3 + roleBonus)), matched, missing };
}
