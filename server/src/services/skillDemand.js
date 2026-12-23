// Which skills employers ask for right now, worked out from the live listings.
//
// The sources are small and lean towards Germany and remote work, so every answer carries the
// number of adverts behind it, and nothing is claimed from too few of them.
import { bump, stamp } from "./cache.js";
import ExternalJob from "../models/ExternalJob.js";
import SkillDemand from "../models/SkillDemand.js";
import { addDays, dayOf } from "./day.js";
import { SOURCES, enabledFeeds, fingerprint } from "./jobFeeds/index.js";
import { ROLE_NAMES, extractSkills } from "./skills.js";

export const WINDOW_DAYS = 14;
export const MIN_ROLE = 10; // adverts needed before a role gets its own figures
export const MIN_ALL = 20;
const MIN_MENTIONS = 5; // on both sides, before a change is shown
const STALE_DAYS = 3;

const top = (values, max) => {
  const n = new Map();
  for (const v of values) if (v) n.set(v, (n.get(v) || 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, max);
};

/** Turns listings into one day's figures. The same advert repeated for several cities counts once. */
export function summarize(jobs) {
  const adverts = [...new Map(jobs.map((j) => [fingerprint({ ...j, remote: true }), j])).values()];
  const named = (list) => list.map(([name, n]) => ({ name, n }));
  return {
    listings: adverts.length,
    sources: [...new Set(adverts.map((j) => j.source))],
    skills: top(adverts.flatMap((j) => j.skills), 40).map(([skill, n]) => ({ skill, n, share: Math.round((n / adverts.length) * 1000) / 10 })),
    companies: named(top(adverts.map((j) => j.company), 8)),
    locations: named(top(jobs.map((j) => (j.remote ? "Remote" : j.location)), 8)),
  };
}

/** The nightly job: today's figures for every role with enough adverts, and for all of them together. */
export async function aggregateDemand() {
  const day = dayOf();
  const at = new Date();
  const jobs = await ExternalJob.find({ source: { $in: enabledFeeds().map((f) => f.id) }, postedAt: { $gte: new Date(at - WINDOW_DAYS * 864e5) } })
    .select("title company location remote role skills source")
    .lean();
  let roles = 0;
  for (const role of ["", ...ROLE_NAMES]) {
    const s = summarize(role ? jobs.filter((j) => j.role === role) : jobs);
    if (s.listings < (role ? MIN_ROLE : MIN_ALL)) continue;
    await SkillDemand.updateOne({ role, day }, { $set: { ...s, at } }, { upsert: true });
    if (role) roles++;
  }
  await clearDemandCache();
  return { listings: jobs.length, roles };
}

export const levelOf = (share) => (share >= 30 ? "High" : share >= 12 ? "Medium" : "Low");

/** % change in a skill's share since last week, or null when there's too little to go on. */
export function weekChange(now, before) {
  if (!now || !before || now.n < MIN_MENTIONS || before.n < MIN_MENTIONS || !before.share) return null;
  return Math.round(((now.share - before.share) / before.share) * 100);
}

const cache = new Map();
export const clearDemandCache = () => {
  cache.clear();
  return bump("demand");
};

/** Current demand for a role; falls back to all technology jobs when the role has too few adverts. */
export async function demandFor(role = "") {
  const hit = cache.get(role);
  const mark = await stamp("demand");
  if (hit?.until > Date.now() && hit.mark === mark) return hit.value;
  const oldest = addDays(dayOf(), -STALE_DAYS);
  const on = enabledFeeds().map((f) => f.id);
  const latest = (r) => (on.length ? SkillDemand.findOne({ role: r, day: { $gte: oldest } }).sort({ day: -1 }).lean() : null);
  const now = (role && (await latest(role))) || (await latest(""));
  let value = { available: false };
  if (now) {
    // Compared with the snapshot closest to a week earlier
    const before = await SkillDemand.findOne({ role: now.role, day: { $lte: addDays(now.day, -6), $gte: addDays(now.day, -9) } }).sort({ day: -1 }).lean();
    const past = new Map(before?.skills.map((s) => [s.skill, s]));
    value = {
      available: true,
      role: now.role,
      asked: role,
      listings: now.listings,
      days: WINDOW_DAYS,
      updatedAt: now.at,
      sources: SOURCES.filter((s) => now.sources.includes(s.id)).map(({ name, homepage }) => ({ name, homepage })),
      skills: now.skills.map((s) => ({ skill: s.skill, share: Math.round(s.share), level: levelOf(s.share), change: weekChange(s, past.get(s.skill)) })),
      companies: now.companies,
      locations: now.locations,
    };
  }
  cache.set(role, { value, mark, until: Date.now() + 5 * 60_000 });
  return value;
}

const RANK = { high: 0, medium: 1, low: 2 };
const LEVELS = ["high", "medium", "low"];

/** Moves missing skills that employers ask for most up a priority, and lists those first. */
export function weightByDemand(missing, demand) {
  if (!demand.available || !Array.isArray(missing)) return missing;
  const share = new Map(demand.skills.map((s) => [s.skill, s.share]));
  return missing
    .map((m, i) => {
      const asked = Math.max(0, ...extractSkills(String(m.skill)).map((s) => share.get(s) || 0));
      const rank = RANK[m.priority] ?? 1;
      return { m: { ...m, priority: LEVELS[levelOf(asked) === "High" ? Math.max(0, rank - 1) : rank] }, asked, i };
    })
    .sort((a, b) => RANK[a.m.priority] - RANK[b.m.priority] || b.asked - a.asked || a.i - b.i)
    .map((x) => x.m);
}
