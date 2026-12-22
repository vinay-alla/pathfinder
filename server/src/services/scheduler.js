// Scheduled work. Every job can be started three ways: POST /api/internal/jobs/:name (GitHub
// Actions, .github/workflows/scheduled.yml), the admin page, and a check while the server is awake.
// Render's free plan sleeps, so the first is the dependable one and the last fills gaps.
import JobRun from "../models/JobRun.js";
import { log, logError } from "./log.js";
import { refreshJobs } from "./refreshJobs.js";
import { aggregateDemand } from "./skillDemand.js";
import { syncProfiles } from "./profiles.js";

export const JOBS = {
  refreshJobs: { everyHours: 6, about: "Fetches live job listings and tells students about strong matches", run: refreshJobs },
  aggregateDemand: { everyHours: 24, about: "Works out which skills the listings ask for, per role", run: aggregateDemand },
  syncProfiles: { everyHours: 24, about: "Refreshes linked GitHub and Codeforces profiles", run: syncProfiles },
};

const LOCK = 10 * 60_000;

/** Runs a job unless it's already running. Never throws: failures are recorded and returned. */
export async function runJob(name, { trigger = "manual" } = {}) {
  const startedAt = new Date();
  try {
    await JobRun.updateOne({ _id: name, lockedUntil: { $lt: startedAt } }, { $set: { startedAt, trigger, lockedUntil: new Date(startedAt.getTime() + LOCK) } }, { upsert: true });
  } catch (e) {
    if (e.code === 11000) return { ok: false, busy: true }; // the upsert collided with a locked run
    throw e;
  }
  let outcome;
  try {
    outcome = { ok: true, result: await JOBS[name].run() };
  } catch (e) {
    logError(e, "scheduled job failed", { job: name });
    outcome = { ok: false, error: String(e.message || e).slice(0, 300) };
  }
  const finishedAt = new Date();
  await JobRun.updateOne({ _id: name }, { $set: { finishedAt, lockedUntil: new Date(0), error: outcome.error || "", result: outcome.result ?? null, ...(outcome.ok && { okAt: finishedAt }) } });
  log.info({ job: name, trigger, ok: outcome.ok, ms: finishedAt - startedAt }, "scheduled job");
  return { ...outcome, ms: finishedAt - startedAt };
}

/** Starts whatever is overdue. */
export async function runDueJobs() {
  const runs = new Map((await JobRun.find().lean()).map((r) => [r._id, r]));
  for (const [name, job] of Object.entries(JOBS)) {
    const last = runs.get(name)?.startedAt;
    if (!last || Date.now() - last >= job.everyHours * 36e5) await runJob(name, { trigger: "server" });
  }
}

export function startScheduler() {
  if (process.env.SCHEDULER === "off") return () => {};
  const check = () => runDueJobs().catch((e) => logError(e, "checking for due jobs failed"));
  const first = setTimeout(check, 15_000); // let the first visitor's page load go first
  const timer = setInterval(check, 15 * 60_000);
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
}
