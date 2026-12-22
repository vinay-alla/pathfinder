// Stored summaries of students, so recruiters' lists are ranked, filtered and paged by the database
// instead of loading every student. User.js rebuilds `card` whenever a student is saved, and the
// matching rules here mirror services/matching.js (test/candidates.test.js compares the two).
import User from "../models/User.js";
import { normSkill } from "./matching.js";
import { candidateSummary } from "./metrics.js";

// Raise this when the way scores are worked out changes: migrate() then rebuilds older cards
export const CARD_VERSION = 1;

export function cardOf(u) {
  const { id: _id, email: _email, ...summary } = candidateSummary(u);
  return { v: CARD_VERSION, ...summary, skillKeys: [...new Set(summary.skills.map(normSkill))] };
}

/** Rebuilds one student's card after a change that didn't go through save() */
export async function refreshCard(id) {
  const u = await User.findById(id);
  if (u?.role === "student") await User.updateOne({ _id: id }, { $set: { card: cardOf(u) } });
}

export async function refreshOldCards() {
  const ids = await User.find({ role: "student", "card.v": { $ne: CARD_VERSION } }).distinct("_id");
  for (const id of ids) await refreshCard(id);
  return ids.length;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const contains = (s) => ({ $regex: escape(s), $options: "i" });

export const SORTS = {
  employability: "card.employability",
  match: "roleMatch",
  ats: "card.metrics.resumeScore",
  coding: "card.metrics.codingScore",
  communication: "card.metrics.communicationScore",
};

/** The same sum as jobMatch(), worked out by the database */
export function matchExpression(job) {
  if (!job) return "$card.employability";
  const keys = job.skills.map(normSkill);
  const round = (x) => ({ $floor: { $add: [x, 0.5] } });
  const matched = { $size: { $filter: { input: { $literal: keys }, as: "k", cond: { $in: ["$$k", { $ifNull: ["$card.skillKeys", []] }] } } } };
  const percent = keys.length ? round({ $multiply: [{ $divide: [matched, keys.length] }, 100] }) : 50;
  const bonus = job.role ? { $cond: [{ $eq: [{ $toLower: "$card.targetRole" }, job.role.toLowerCase()] }, 10, 0] } : 0;
  return { $min: [100, round({ $add: [{ $multiply: [percent, 0.6] }, { $multiply: ["$card.employability", 0.3] }, bonus] })] };
}

export function textFilter({ q, college, skill }) {
  const and = [];
  if (q.trim()) and.push({ $or: [{ "card.name": contains(q.trim()) }, { "card.targetRole": contains(q.trim()) }] });
  if (college) and.push({ "card.college": college });
  for (const s of skill.split(",").map((x) => x.trim()).filter(Boolean)) and.push({ "card.skills": contains(s) });
  return and.length ? { $and: and } : {};
}

// Only what a list needs: never the resume, activity or lessons
const FIELDS = { email: 1, card: 1, openToRecruiters: 1, codingProfiles: 1, roleMatch: 1 };

/** One page, best first. */
export function rankedPage(match, { job, sort = "employability", skip = 0, limit }) {
  const key = SORTS[Object.hasOwn(SORTS, sort) ? sort : "employability"];
  const ranked = [{ $match: match }];
  // Without a job, "match" is the employability index, which has an index of its own
  if (job) ranked.push({ $set: { roleMatch: matchExpression(job) } });
  const by = key === "roleMatch" && !job ? SORTS.employability : key;
  return User.aggregate([...ranked, { $sort: { [by]: -1, ...(by !== SORTS.employability && { [SORTS.employability]: -1 }), _id: 1 } }, { $skip: skip }, { $limit: limit }, { $project: FIELDS }]);
}

export async function countMatching(match, job, atLeast) {
  const [r] = await User.aggregate([{ $match: match }, { $set: { roleMatch: matchExpression(job) } }, { $match: { roleMatch: { $gte: atLeast } } }, { $count: "n" }]);
  return r?.n || 0;
}
