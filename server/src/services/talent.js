// The numbers behind recruiter analytics. What's true for every recruiter (the open talent pool) is
// worked out by the database at most every few minutes and stored; what's theirs alone (their
// applicants and hiring stages) is small and always read fresh.
import TalentStats, { worldOf } from "../models/TalentStats.js";
import User from "../models/User.js";
import { matchExpression } from "./candidates.js";
import { sameWorld } from "./demo.js";
import { mailEnabled } from "./mailer.js";

export const FRESH_MS = 5 * 60_000;
const BANDS = [["80-100", 80, 101], ["60-79", 60, 80], ["40-59", 40, 60], ["0-39", 0, 40]];
const SUMS = { match: "$roleMatch", ats: "$card.metrics.resumeScore", coding: "$card.metrics.codingScore", communication: "$card.metrics.communicationScore", employability: "$card.employability" };
const KEEP = 500; // names of skills and colleges to remember; the page shows ten skills

const countIf = (cond) => ({ $sum: { $cond: [cond, 1, 0] } });
const tally = (path) => [{ $group: { _id: path, n: { $sum: 1 } } }, { $sort: { n: -1, _id: 1 } }, { $limit: KEEP }];

/** Adds up the matching students inside the database. */
async function addUp(match, job) {
  const [r] = await User.aggregate([
    { $match: match },
    { $project: { card: { employability: 1, metrics: 1, skills: 1, college: 1 }, roleMatch: matchExpression(job) } },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              n: { $sum: 1 },
              strong: countIf({ $gte: ["$roleMatch", 70] }),
              ...Object.fromEntries(Object.entries(SUMS).map(([k, path]) => [k, { $sum: path }])),
              ...Object.fromEntries(BANDS.map(([, lo, hi], i) => [`band${i}`, countIf({ $and: [{ $gte: ["$card.employability", lo] }, { $lt: ["$card.employability", hi] }] })])),
            },
          },
        ],
        skills: [{ $unwind: "$card.skills" }, ...tally("$card.skills")],
        colleges: tally("$card.college"),
      },
    },
  ]);
  const list = (rows) => rows.map((x) => [x._id, x.n]);
  return { totals: r.totals[0] || { n: 0 }, skills: list(r.skills), colleges: list(r.colleges) };
}

const working = new Map(); // so that a crowd arriving together asks once
async function openPool(recruiter, job) {
  const verified = mailEnabled() && worldOf(recruiter) === "real";
  const id = `${worldOf(recruiter)}:${verified ? "verified" : "all"}:${job?._id || ""}`;
  const saved = await TalentStats.findById(id).lean();
  if (saved && Date.now() - saved.at < FRESH_MS) return saved;
  if (!working.has(id)) {
    const at = new Date();
    const match = { role: "student", openToRecruiters: true, disabled: { $ne: true }, ...(verified && { emailVerified: true }), ...sameWorld(recruiter) };
    const work = addUp(match, job)
      .then(async (stats) => {
        await TalentStats.updateOne({ _id: id }, { $set: { stats, at, world: worldOf(recruiter) } }, { upsert: true });
        return { stats, at };
      })
      .finally(() => working.delete(id));
    working.set(id, work);
  }
  return working.get(id);
}

function merge(a, b) {
  const keys = new Set([...Object.keys(a.totals), ...Object.keys(b.totals)]);
  const lists = (x, y) => {
    const m = new Map(x);
    for (const [k, n] of y) m.set(k, (m.get(k) || 0) + n);
    return [...m].sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1));
  };
  return { totals: Object.fromEntries([...keys].map((k) => [k, (a.totals[k] || 0) + (b.totals[k] || 0)])), skills: lists(a.skills, b.skills), colleges: lists(a.colleges, b.colleges) };
}

/** @param visible the filter for students this recruiter may see @param pipes their hiring stages, by student id */
export async function talentAnalytics(recruiter, { visible, applicants, pipes, job, statuses }) {
  const staged = pipes.filter((p) => p.status !== "new");
  const [pool, extra, seen] = await Promise.all([
    openPool(recruiter, job),
    // Applying shares a profile with this recruiter even if it's hidden from the others
    applicants.length ? addUp({ $and: [visible, { _id: { $in: applicants }, openToRecruiters: { $ne: true } }] }, job) : null,
    staged.length ? User.find({ $and: [visible, { _id: { $in: staged.map((p) => p.candidate) } }] }).distinct("_id") : [],
  ]);
  const { totals: t, skills, colleges } = extra ? merge(pool.stats, extra) : pool.stats;
  const stillSeen = new Set(seen.map(String));
  const count = (s) => staged.filter((p) => p.status === s && stillSeen.has(String(p.candidate))).length;
  const mean = (k) => Math.round((t[k] || 0) / (t.n || 1));
  const decided = count("hired") + count("rejected");
  return {
    updatedAt: pool.at,
    totals: { talent: t.n, strongMatches: t.strong || 0, hireRate: decided ? Math.round((count("hired") / decided) * 100) : 0, avgRoleMatch: mean("match") },
    averages: { ats: mean("ats"), coding: mean("coding"), communication: mean("communication"), employability: mean("employability") },
    funnel: statuses.map((s) => ({ status: s, count: s === "new" ? Math.max(0, t.n - stillSeen.size) : count(s) })),
    topSkills: skills.slice(0, 10).map(([skill, n]) => ({ skill, count: n })),
    colleges: colleges.map(([college, n]) => ({ college, count: n })),
    scoreBands: BANDS.map(([label], i) => ({ label, count: t[`band${i}`] || 0 })),
  };
}
