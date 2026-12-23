// Live job listings from other sites: fetch → normalize → dedupe → save.
//
// Each adapter gives { id, name, homepage, about, minHours, fetch(), normalize(raw) }. Adding a
// source means adding an adapter here, after reading its terms (docs/REALTIME_PLAN.md).
// JOB_FEEDS picks the sources ("remotive,arbeitnow"); "none" turns them off.
import ExternalJob, { MAX_AGE_DAYS } from "../../models/ExternalJob.js";
import FeedRun from "../../models/FeedRun.js";
import { bump, stamp } from "../cache.js";
import { log } from "../log.js";
import { extractSkills, isTechnical, roleOf } from "../skills.js";
import { arbeitnow } from "./arbeitnow.js";
import { remotive } from "./remotive.js";

const ADAPTERS = { remotive, arbeitnow };
export const SOURCES = Object.values(ADAPTERS).map(({ id, name, homepage, about }) => ({ id, name, homepage, about }));
const STALE_AFTER = 24 * 36e5;

export const allFeeds = () => Object.values(ADAPTERS);

export function enabledFeeds() {
  const wanted = process.env.JOB_FEEDS?.trim().toLowerCase();
  if (!wanted) return Object.values(ADAPTERS);
  return wanted.split(",").map((s) => ADAPTERS[s.trim()]).filter(Boolean);
}

const simple = (s) => s.toLowerCase().replace(/\((?:[mwfdx]\s*[/|]\s*)+[mwfdx]\)/g, "").replace(/[^\p{L}\p{N}+#]+/gu, " ").trim();
/** The same opening advertised on two sites (or twice on one) gets the same fingerprint. */
export const fingerprint = (j) => [j.title, j.company, j.remote ? "remote" : j.location].map(simple).join("|");

/** One raw listing → an ExternalJob, or null if it's broken, too old or nothing to do with our roles. */
export function toJob(adapter, raw, now = Date.now()) {
  let j;
  try {
    j = adapter.normalize(raw);
  } catch {
    return null;
  }
  const { text, ...job } = j;
  const age = now - job.postedAt?.getTime();
  if (!job.sourceId || !job.title || !job.company || !job.url || !(age < MAX_AGE_DAYS * 864e5)) return null;
  const role = roleOf(job.title);
  const skills = extractSkills(`${job.title}\n${text}`);
  // The feeds also carry nurses, drivers and sales reps; and without skills there is nothing to match on
  if (role ? !skills.length : skills.filter(isTechnical).length < 3) return null;
  return { ...job, source: adapter.id, role, skills: skills.slice(0, 20), description: text.length > 500 ? `${text.slice(0, 500).replace(/\s\S*$/, "")} …` : text, fingerprint: fingerprint(job) };
}

/** Fetches one source and saves what changed. Never throws: the outcome is recorded and returned. */
async function refreshFeed(adapter) {
  const last = await FeedRun.findById(adapter.id).lean();
  // Even "Refresh now" keeps to what the source allows (after a failure too: that was also a request)
  if (last?.triedAt && Date.now() - last.triedAt < adapter.minHours * 36e5)
    return { source: adapter.id, skipped: true, nextAt: new Date(last.triedAt.getTime() + adapter.minHours * 36e5), added: [] };
  const triedAt = new Date();
  try {
    const raw = await adapter.fetch();
    const jobs = new Map();
    for (const r of raw) {
      const j = toJob(adapter, r);
      if (j && ![...jobs.values()].some((x) => x.fingerprint === j.fingerprint)) jobs.set(j.sourceId, j);
    }
    const list = [...jobs.values()];
    // Leave out anything another source already lists
    const elsewhere = new Set(await ExternalJob.distinct("fingerprint", { source: { $ne: adapter.id }, fingerprint: { $in: list.map((j) => j.fingerprint) } }));
    const keep = list.filter((j) => !elsewhere.has(j.fingerprint));
    const known = new Set(await ExternalJob.distinct("sourceId", { source: adapter.id, sourceId: { $in: keep.map((j) => j.sourceId) } }));
    if (keep.length)
      await ExternalJob.bulkWrite(
        keep.map((j) => ({ updateOne: { filter: { source: j.source, sourceId: j.sourceId }, update: { $set: { ...j, fetchedAt: triedAt } }, upsert: true } })),
        { ordered: false }
      );
    if (adapter.complete && raw.length) await ExternalJob.deleteMany({ source: adapter.id, fetchedAt: { $lt: triedAt } });
    const added = keep.filter((j) => !known.has(j.sourceId));
    const result = { fetched: raw.length, kept: keep.length, added: added.length };
    await FeedRun.findByIdAndUpdate(adapter.id, { $set: { triedAt, okAt: triedAt, error: "", ...result }, $inc: { runs: 1 } }, { upsert: true });
    return { source: adapter.id, ...result, added };
  } catch (e) {
    const error = String(e.message || e).slice(0, 200);
    log.warn({ source: adapter.id, reason: error }, "job feed failed");
    await FeedRun.findByIdAndUpdate(adapter.id, { $set: { triedAt, error, errorAt: triedAt }, $inc: { runs: 1, failures: 1 } }, { upsert: true });
    return { source: adapter.id, error, added: [] };
  }
}

export async function refreshFeeds() {
  const results = [];
  for (const adapter of enabledFeeds()) results.push(await refreshFeed(adapter));
  await clearMarketCache();
  return results;
}

// Listings change a few times a day but are read on every visit to Jobs, so keep them in memory
let cache = null;
let statusCache = null;
export const clearMarketCache = () => {
  cache = statusCache = null;
  return bump("market"); // so other copies of the server drop theirs too
};
export const marketJobs = async () => (await marketList()).jobs;
/** The listings, newest first, and an id that changes when they do. */
export async function marketList() {
  const now = await stamp("market");
  if (cache?.until > Date.now() && cache.stamp === now) return cache;
  const on = enabledFeeds().map((f) => f.id);
  const jobs = on.length ? await ExternalJob.find({ source: { $in: on } }).sort({ postedAt: -1, _id: 1 }).limit(2000).lean() : [];
  cache = { jobs, id: `${now}:${on}:${jobs.length}:${jobs[0]?._id}:${jobs.at(-1)?._id}`, stamp: now, until: Date.now() + 60_000 };
  return cache;
}

/** How fresh the listings are, for the "Updated ... ago" line. */
export async function marketStatus() {
  const now = await stamp("market");
  if (!(statusCache?.until > Date.now() && statusCache.stamp === now)) {
    const [runs, counts] = await Promise.all([FeedRun.find().lean(), ExternalJob.aggregate([{ $group: { _id: "$source", n: { $sum: 1 } } }])]);
    statusCache = { runs, counts, stamp: now, until: Date.now() + 60_000 };
  }
  const { runs, counts } = statusCache;
  const sources = enabledFeeds().map(({ id, name, homepage, about }) => {
    const run = runs.find((r) => r._id === id);
    return { id, name, homepage, about, count: counts.find((c) => c._id === id)?.n || 0, updatedAt: run?.okAt || null, failing: Boolean(run?.error) };
  });
  const updatedAt = sources.reduce((a, s) => (s.updatedAt > a ? s.updatedAt : a), null);
  return { sources, updatedAt, stale: !updatedAt || Date.now() - updatedAt > STALE_AFTER };
}

/** What the browser gets for one listing. */
export const publicMarketJob = (j) => ({
  id: String(j._id),
  source: j.source,
  sourceName: ADAPTERS[j.source]?.name || j.source,
  url: j.url,
  title: j.title,
  company: j.company,
  role: j.role,
  type: j.type,
  pay: j.salaryText,
  location: j.location,
  remote: j.remote,
  lang: j.lang,
  description: j.description,
  skills: j.skills,
  postedAt: j.postedAt,
});

/** Filters shared by the public page and the signed-in Jobs page. */
export function marketFilter(query) {
  const text = (v) => (typeof v === "string" ? v.trim().toLowerCase().slice(0, 80) : "");
  const [q, type, location, role] = [text(query.q), text(query.type), text(query.location), text(query.role)];
  const days = Math.min(30, Math.max(0, parseInt(query.days, 10) || 0));
  const since = days ? Date.now() - days * 864e5 : 0;
  return (j) =>
    (!q || [j.title, j.company, j.role, j.location, ...(j.skills || [])].some((s) => String(s || "").toLowerCase().includes(q))) &&
    (!type || String(j.type || "").toLowerCase() === type) &&
    (!location || String(j.location || "").toLowerCase().includes(location)) &&
    (!role || String(j.role || "").toLowerCase() === role) &&
    (query.remote !== "1" || j.remote || /remote/i.test(j.location || "")) &&
    (query.english !== "1" || (j.lang || "en") === "en") &&
    (!since || new Date(j.postedAt) >= since);
}
