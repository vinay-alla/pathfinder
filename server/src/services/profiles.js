// Public coding profiles a student links: GitHub and Codeforces through their official APIs.
// LeetCode has no API and its terms forbid scraping, so it's only a link and nothing is read from it.
//
// Anyone can type anyone's username. A profile is "verified" once the student proves it's theirs, by
// signing in with that GitHub account or by putting a one-time code in the public profile. Until
// then its numbers are shown to the student only: they never touch a score or reach a recruiter.
import crypto from "node:crypto";
import User from "../models/User.js";
import { refreshCard } from "./candidates.js";
import { ServiceError, getJSON } from "./http.js";

const DAY = 864e5;
export const SYNC_GAP = 10 * 60_000; // "sync now" at most this often
export const STALE_AFTER = 30 * DAY; // numbers we couldn't refresh for this long stop counting

const github = {
  name: "GitHub",
  pattern: /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i,
  proofField: "bio",
  /** Who the account belongs to, and the public text a code can be placed in */
  async account(username) {
    const u = await gh(`/users/${encodeURIComponent(username)}`);
    return { id: String(u.id), username: u.login, url: `https://github.com/${u.login}`, text: String(u.bio || "") };
  },
  async stats(username) {
    const u = encodeURIComponent(username);
    const [all, events] = await Promise.all([gh(`/users/${u}/repos?per_page=100&sort=pushed`), gh(`/users/${u}/events/public?per_page=100`)]);
    const own = all.filter((r) => !r.fork && r.size !== 0);
    const languages = new Map();
    for (const r of own) if (r.language) languages.set(r.language, (languages.get(r.language) || 0) + 1);
    const pushes = events.filter((e) => e.type === "PushEvent" && Date.now() - new Date(e.created_at) < 30 * DAY);
    return {
      repos: own.length, // own repositories with code in them, of the 100 most recently updated
      activeRepos: own.filter((r) => Date.now() - new Date(r.pushed_at) < 365 * DAY).length,
      stars: own.reduce((n, r) => n + (r.stargazers_count || 0), 0),
      languages: [...languages].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6).map(([name, repos]) => ({ name, repos })),
      activeDays: new Set(pushes.map((e) => e.created_at.slice(0, 10))).size, // days with a public push, last 30
      lastPush: own[0]?.pushed_at || null,
    };
  },
};
const gh = (path) =>
  getJSON("github", `https://api.github.com${path}`, {
    retries: 1,
    headers: { Accept: "application/vnd.github+json", ...(process.env.GITHUB_TOKEN && { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` }) },
  });

const codeforces = {
  name: "Codeforces",
  pattern: /^[\w.-]{3,24}$/,
  proofField: "organization",
  async account(username) {
    const u = (await cf(`user.info?handles=${encodeURIComponent(username)}`))[0];
    return { id: String(u.registrationTimeSeconds), username: u.handle, url: `https://codeforces.com/profile/${u.handle}`, text: [u.organization, u.firstName, u.lastName].join(" "), rating: u.rating || 0, maxRating: u.maxRating || 0, rank: u.rank || "" };
  },
  async stats(username, account) {
    const subs = await cf(`user.status?handle=${encodeURIComponent(username)}&from=1&count=5000`);
    const solved = new Set(subs.filter((s) => s.verdict === "OK").map((s) => `${s.problem.contestId || s.problem.problemsetName}-${s.problem.index}`));
    return { rating: account.rating, maxRating: account.maxRating, rank: account.rank, solved: solved.size };
  },
};
// Codeforces allows one request every two seconds, so requests wait in line
export const CF_GAP = { value: 2100 };
let line = Promise.resolve();
function cf(path) {
  const turn = line.then(() => getJSON("codeforces", `https://codeforces.com/api/${path}`, { retries: 0 }));
  line = turn.catch(() => {}).then(() => new Promise((r) => setTimeout(r, CF_GAP.value)));
  return turn.then((d) => {
    if (d.status !== "OK") throw new ServiceError("codeforces refused the request");
    return d.result;
  });
}

const leetcode = { name: "LeetCode", pattern: /^[\w-]{1,30}$/, linkOnly: true };

export const SITES = { github, codeforces, leetcode };
export const SYNCED = ["github", "codeforces"];
export const PROFILE_SOURCES = [
  { id: "github", name: "GitHub", homepage: "https://github.com", about: "Public repositories and activity of linked accounts", limit: process.env.GITHUB_TOKEN ? "5,000 requests an hour" : "60 requests an hour, so 15 profiles a day" },
  { id: "codeforces", name: "Codeforces", homepage: "https://codeforces.com", about: "Public rating and solved problems of linked accounts", limit: "1 request every 2 seconds" },
].map((s) => ({ ...s, enabled: () => isOn(s.id) }));
export const isOn = (kind) => {
  const v = (process.env.PROFILE_SYNC || "github,codeforces").toLowerCase().split(",").map((s) => s.trim());
  return SITES[kind].linkOnly || v.includes(kind);
};

const missing = (e) => e.status === 404 || e.status === 400;
/** What to tell the student when a call fails */
export const explain = (kind, e) => (missing(e) ? `We couldn't find that ${SITES[kind].name} account.` : `${SITES[kind].name} isn't answering right now. Try again in a few minutes.`);

const field = (kind) => `codingProfiles.${kind}`;
const save = async (userId, kind, old, set) => {
  await User.updateOne({ _id: userId, [`${field(kind)}.username`]: old.username }, { $set: Object.fromEntries(Object.entries(set).map(([k, v]) => [`${field(kind)}.${k}`, v])) });
  await refreshCard(userId);
};

/** Links a username. Throws ServiceError if the account can't be looked up. */
export async function linkProfile(user, kind, username) {
  const site = SITES[kind];
  let profile;
  if (site.linkOnly) profile = { username, url: `https://leetcode.com/u/${username}/`, linkedAt: new Date() };
  else {
    const a = await site.account(username);
    const owned = kind === "github" && user.providers?.github === a.id;
    profile = { username: a.username, accountId: a.id, url: a.url, linkedAt: new Date(), code: `pf-${crypto.randomBytes(5).toString("hex")}`, verified: false, stats: null, error: "" };
    if (owned) Object.assign(profile, { verified: true, verifiedAt: new Date(), proof: "sign-in" });
    try {
      profile.stats = await site.stats(a.username, a);
      profile.syncedAt = new Date();
    } catch (e) {
      profile.error = explain(kind, e); // the link still stands; the daily sync tries again
    }
    profile.triedAt = new Date();
  }
  await User.updateOne({ _id: user._id }, { $set: { [field(kind)]: profile } });
  await refreshCard(user._id);
  if (profile.verified) await claim(user._id, kind, profile.accountId);
}

/** Looks for the one-time code in the public profile. Returns whether it was there. */
export async function verifyProfile(user, kind) {
  const p = user.codingProfiles[kind];
  const a = await SITES[kind].account(p.username);
  if (a.id !== p.accountId || !a.text.includes(p.code)) return false;
  await save(user._id, kind, p, { verified: true, verifiedAt: new Date(), proof: "code" });
  await claim(user._id, kind, a.id);
  return true;
}

// One account can't prove two students: the newest proof wins
async function claim(userId, kind, accountId) {
  const others = await User.find({ _id: { $ne: userId }, [`${field(kind)}.accountId`]: accountId, [`${field(kind)}.verified`]: true }).distinct("_id");
  for (const id of others) {
    await User.updateOne({ _id: id }, { $set: { [`${field(kind)}.verified`]: false } });
    await refreshCard(id);
  }
}

/** Refreshes one linked profile. A failure keeps the older numbers and their date. */
export async function syncProfile(user, kind) {
  const p = user.codingProfiles[kind];
  const triedAt = new Date();
  try {
    const a = await SITES[kind].account(p.username);
    // Usernames can be given up and taken by someone else
    if (a.id !== p.accountId) {
      await save(user._id, kind, p, { triedAt, verified: false, stats: null, error: "This username now belongs to a different account. Unlink it and link your current one." });
      return false;
    }
    const stats = await SITES[kind].stats(p.username, a);
    await save(user._id, kind, p, { triedAt, syncedAt: new Date(), stats, error: "" });
    return true;
  } catch (e) {
    await save(user._id, kind, p, missing(e) ? { triedAt, verified: false, stats: null, error: explain(kind, e) } : { triedAt, error: explain(kind, e) });
    if (!missing(e)) throw e;
    return false;
  }
}

/** The daily job. Oldest first and capped, so a large campus stays inside each API's limits. */
export async function syncProfiles() {
  const caps = { github: process.env.GITHUB_TOKEN ? 300 : 15, codeforces: 30 };
  const results = await Promise.all(
    SYNCED.filter(isOn).map(async (kind) => {
      const due = await User.find({ disabled: { $ne: true }, [`${field(kind)}.accountId`]: { $exists: true }, $or: [{ [`${field(kind)}.triedAt`]: { $lt: new Date(Date.now() - 20 * 36e5) } }, { [`${field(kind)}.triedAt`]: null }] })
        .sort({ [`${field(kind)}.triedAt`]: 1 })
        .limit(caps[kind])
        .select("codingProfiles");
      let synced = 0;
      for (const u of due) {
        try {
          if (await syncProfile(u, kind)) synced++;
        } catch (e) {
          return { kind, due: due.length, synced, error: e.message }; // the service is down: leave the rest for next time
        }
      }
      return { kind, due: due.length, synced };
    })
  );
  // Numbers that have just turned too old stop counting, so those scores are worked out again
  for (const kind of SYNCED) {
    const at = `${field(kind)}.syncedAt`;
    for (const id of await User.find({ [at]: { $lt: new Date(Date.now() - STALE_AFTER), $gt: new Date(Date.now() - STALE_AFTER - 3 * DAY) } }).distinct("_id")) await refreshCard(id);
  }
  return { profiles: results };
}

// ---- What the numbers are used for ---------------------------------------------------------

const counts = (p) => p?.verified && p.stats && Date.now() - new Date(p.syncedAt) < STALE_AFTER;
const clamp = (n) => Math.min(100, Math.max(0, Math.round(n)));

/** 0-100 from Codeforces: solved problems up to 60, or a contest rating (1200 = 60, 1600 = 100) */
export function codeforcesScore(u) {
  const p = u.codingProfiles?.codeforces;
  return counts(p) ? Math.max(Math.min(60, Math.round(p.stats.solved / 3)), clamp((p.stats.maxRating - 600) / 10)) : 0;
}
/** Up to 20 portfolio points: 4 for each own repository updated in the past year */
export function githubPoints(u) {
  const p = u.codingProfiles?.github;
  return counts(p) ? Math.min(20, p.stats.activeRepos * 4) : 0;
}

/** The student's own view, code included */
export const ownProfiles = (u) => {
  const saved = u.toObject().codingProfiles || {};
  return Object.fromEntries(
    Object.entries(SITES).map(([kind, site]) => [
      kind,
      { name: site.name, on: isOn(kind), linkOnly: !!site.linkOnly, proofField: site.proofField, profile: saved[kind]?.username ? saved[kind] : null },
    ])
  );
};

/** For recruiters: only if the student chose to be visible, and only what's proven. LeetCode stays a plain link. */
export const recruiterProfiles = (u) =>
  !u.openToRecruiters
    ? []
    : Object.keys(SITES)
        .map((kind) => ({ kind, p: u.codingProfiles?.[kind] }))
        .filter(({ kind, p }) => p?.username && (SITES[kind].linkOnly || counts(p)))
        .map(({ kind, p }) => ({ kind, name: SITES[kind].name, username: p.username, url: p.url, verified: !!p.verified, stats: p.stats || null, syncedAt: p.syncedAt || null }));
