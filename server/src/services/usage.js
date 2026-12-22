// Our own usage counts: which pages are opened and which features are used, as daily totals.
// Nobody is identified, so there is nothing to link, sell or delete per person.
import UsageCount from "../models/UsageCount.js";
import { addDays, dayOf } from "./day.js";
import { isDemo } from "./demo.js";
import { log } from "./log.js";

const KEEP_DAYS = 180;
const FLUSH_MS = 30_000;
const MAX_PENDING = 2000;

// Only these names are ever stored, so an address can't smuggle anything in
const PAGES = [
  "/", "/start", "/login", "/privacy", "/live-jobs",
  "/app", "/app/skill-gap", "/app/roadmap", "/app/practice", "/app/dsa", "/app/interview", "/app/resume", "/app/learn", "/app/projects", "/app/communication",
  "/app/mentoring", "/app/jobs", "/app/progress", "/app/settings", "/app/pipeline", "/app/analytics", "/app/students",
];
const GROUPS = [
  [/^\/app\/learn\/.+/, "/app/learn/lesson"],
  [/^\/app\/candidates\/.+/, "/app/candidate"],
  [/^\/app\/students\/.+/, "/app/students/one"],
  [/^\/app\/mentees\/.+/, "/app/mentee"],
];
/** A page's name, or null for pages we don't count (admin, sign-in links, unknown addresses) */
export function pageName(path) {
  if (typeof path !== "string" || path.length > 200) return null;
  const p = path.replace(/(.)\/+$/, "$1");
  return PAGES.includes(p) ? p : GROUPS.find(([rx]) => rx.test(p))?.[1] || null;
}

// A successful request that means "someone used this"
const FEATURES = [
  ["POST", /^\/api\/ai\/skill-gap$/, "Skill gap"],
  ["POST", /^\/api\/ai\/roadmap$/, "Roadmap"],
  ["POST", /^\/api\/resume\/score$/, "ATS scan"],
  ["POST", /^\/api\/resume\/rewrite$/, "Bullet rewrite"],
  ["POST", /^\/api\/resume\/parse$/, "Resume import"],
  ["POST", /^\/api\/bank\/[\w-]+\/solve$/, "Problem solved"],
  ["POST", /^\/api\/jobs\/\w+\/apply$/, "Job application"],
  ["POST", /^\/api\/recruiter\/jobs$/, "Job posted"],
  ["PATCH", /^\/api\/recruiter\/pipeline\/\w+$/, "Candidate moved"],
  ["PUT", /^\/api\/profiles\/\w+$/, "Coding profile linked"],
  ["POST", /^\/api\/auth\/register$/, "Sign-up"],
];
export const featureName = (method, path) => FEATURES.find(([m, rx]) => m === method && rx.test(path))?.[2] || null;

let pending = new Map();
let timer = null;

function add(kind, name, user) {
  const key = JSON.stringify([dayOf(), kind, name, user?.role || "visitor", Boolean(user && isDemo(user))]);
  if (!pending.has(key) && pending.size >= MAX_PENDING) return;
  pending.set(key, (pending.get(key) || 0) + 1);
  // Written in batches: a page view shouldn't cost a database write
  timer ??= setTimeout(() => flushUsage().catch((e) => log.warn({ reason: e.message }, "usage counts not saved")), FLUSH_MS).unref();
}

export async function flushUsage() {
  clearTimeout(timer);
  timer = null;
  const batch = pending;
  pending = new Map();
  if (!batch.size) return;
  await UsageCount.bulkWrite(
    [...batch].map(([key, n]) => {
      const [day, kind, name, role, demo] = JSON.parse(key);
      return { updateOne: { filter: { day, kind, name, role, demo }, update: { $inc: { n }, $setOnInsert: { expireAt: new Date(Date.parse(day) + KEEP_DAYS * 864e5) } }, upsert: true } };
    }),
    { ordered: false }
  );
}

/** Browsers can ask not to be counted */
export const optedOut = (req) => req.get("DNT") === "1" || req.get("Sec-GPC") === "1";

export function countView(path, user) {
  const name = pageName(path);
  if (name) add("view", name, user);
}

export function countFeatures(req, res, next) {
  const name = featureName(req.method, req.originalUrl.split("?")[0]);
  if (name && !optedOut(req)) res.on("finish", () => res.statusCode < 400 && add("feature", name, req.user));
  next();
}

export async function usageReport({ days = 30, demo = false } = {}) {
  const from = addDays(dayOf(), 1 - days);
  const rows = await UsageCount.find({ day: { $gte: from }, ...(!demo && { demo: false }) }).lean();
  const sum = (kind, by) => {
    const totals = {};
    for (const r of rows) if (r.kind === kind) totals[r[by]] = (totals[r[by]] || 0) + r.n;
    return totals;
  };
  const ranked = (totals) => Object.entries(totals).map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  const perDay = sum("view", "day");
  return {
    days: Array.from({ length: days }, (_, i) => addDays(from, i)).map((day) => ({ day, views: perDay[day] || 0 })),
    pages: ranked(sum("view", "name")).slice(0, 12),
    features: ranked(sum("feature", "name")),
    roles: ranked(sum("view", "role")),
  };
}
