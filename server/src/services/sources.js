// Everything Pathfinder reads from outside, for the admin's Data sources page.
import ExternalJob from "../models/ExternalJob.js";
import FeedRun from "../models/FeedRun.js";
import JobRun from "../models/JobRun.js";
import SkillDemand from "../models/SkillDemand.js";
import User from "../models/User.js";
import { serviceState } from "./http.js";
import { allFeeds, enabledFeeds } from "./jobFeeds/index.js";
import { PROFILE_SOURCES } from "./profiles.js";
import { JOBS } from "./scheduler.js";

export async function dataSources() {
  const [runs, jobRuns, listings, demandDay, ...linked] = await Promise.all([
    FeedRun.find().lean(),
    JobRun.find().lean(),
    ExternalJob.aggregate([{ $group: { _id: "$source", n: { $sum: 1 } } }]),
    SkillDemand.findOne().sort({ day: -1 }).select("day").lean(),
    ...PROFILE_SOURCES.map((s) => User.countDocuments({ [`codingProfiles.${s.id}.accountId`]: { $exists: true } })),
  ]);
  const on = new Set(enabledFeeds().map((f) => f.id));
  const now = Date.now();

  const feeds = allFeeds().map(({ id, name, homepage, about, minHours }) => {
    const r = runs.find((x) => x._id === id);
    const nextAt = r?.triedAt ? new Date(r.triedAt.getTime() + minHours * 36e5) : null;
    return {
      id, name, homepage, about,
      enabled: on.has(id),
      items: listings.find((l) => l._id === id)?.n || 0,
      triedAt: r?.triedAt || null,
      okAt: r?.okAt || null,
      last: r?.okAt ? { fetched: r.fetched, kept: r.kept, added: r.added } : null,
      error: r?.error || "",
      errorAt: r?.errorAt || null,
      runs: r?.runs || 0,
      failures: r?.failures || 0,
      // The source's own limit: refreshing sooner does nothing
      nextAt: nextAt > now ? nextAt : null,
      pausedUntil: serviceState(id).pausedUntil,
    };
  });
  const profileRun = jobRuns.find((r) => r._id === "syncProfiles")?.result?.profiles || [];
  const profiles = PROFILE_SOURCES.map((s, i) => {
    const last = profileRun.find((p) => p.kind === s.id);
    return { ...s, enabled: s.enabled(), items: linked[i], last: last ? { due: last.due, synced: last.synced } : null, error: last?.error || "", pausedUntil: serviceState(s.id).pausedUntil };
  });
  const jobs = Object.entries(JOBS).map(([id, { about, everyHours }]) => {
    const r = jobRuns.find((x) => x._id === id);
    return { id, about, everyHours, startedAt: r?.startedAt || null, finishedAt: r?.finishedAt || null, okAt: r?.okAt || null, error: r?.error || "", trigger: r?.trigger || "", running: Boolean(r && r.lockedUntil > now) };
  });
  return { feeds, profiles, jobs, demandDay: demandDay?.day || null, schedule: Boolean(process.env.INTERNAL_CRON_TOKEN) };
}
