// Linked coding profiles: proof of ownership, scores, recruiters, refreshes. All HTTP is mocked.
import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { del, get, post, put, signUp, startApi } from "./harness.js";

const { default: User } = await import("../src/models/User.js");
const { resetBreakers } = await import("../src/services/http.js");
const { CF_GAP, STALE_AFTER, syncProfiles } = await import("../src/services/profiles.js");
const { computeMetrics } = await import("../src/services/metrics.js");
CF_GAP.value = 0;

startApi();

const realFetch = globalThis.fetch;
const ghUser = { id: 42, login: "Octo-Student", bio: "" };
const cfUser = { handle: "Octo_CF", registrationTimeSeconds: 1500000000, rating: 1350, maxRating: 1400, rank: "pupil", organization: "" };
const now = new Date().toISOString();
const solved = (i, verdict = "OK") => ({ verdict, problem: { contestId: 1, index: String(i) } });
let down = false;
let calls = 0;
globalThis.fetch = async (url, opts) => {
  const u = new URL(url);
  if (u.hostname === "127.0.0.1") return realFetch(url, opts);
  calls++;
  if (down) return new Response("", { status: 503 });
  if (u.hostname === "api.github.com") {
    if (!/^\/users\/octo-student/i.test(u.pathname)) return Response.json({}, { status: 404 });
    if (u.pathname.endsWith("/repos"))
      return Response.json([
        { fork: false, size: 9, language: "Python", stargazers_count: 2, pushed_at: now },
        { fork: false, size: 9, language: "Python", stargazers_count: 1, pushed_at: "2020-01-01T00:00:00Z" },
        { fork: false, size: 0, language: null, stargazers_count: 0, pushed_at: now },
        { fork: true, size: 99, language: "C", stargazers_count: 900, pushed_at: now },
      ]);
    if (u.pathname.endsWith("/public")) return Response.json([{ type: "PushEvent", created_at: now }, { type: "PushEvent", created_at: now }, { type: "WatchEvent", created_at: now }]);
    return Response.json(ghUser);
  }
  assert.equal(u.hostname, "codeforces.com", "nothing else is ever called");
  if (u.pathname.endsWith("user.info")) return /octo_cf/i.test(u.search) ? Response.json({ status: "OK", result: [cfUser] }) : Response.json({ status: "FAILED", comment: "not found" }, { status: 400 });
  return Response.json({ status: "OK", result: [solved(1), solved(1), solved(2), solved(3, "WRONG_ANSWER")] });
};
after(() => (globalThis.fetch = realFetch));

let n = 0;
let me;
beforeEach(async () => {
  down = false;
  ghUser.bio = cfUser.organization = "";
  ghUser.id = 42;
  resetBreakers();
  me = await signUp(`Coder ${++n}`);
});
const doc = () => User.findById(me.id);
const rewind = (kind, ms) => User.updateOne({ _id: me.id }, { $set: { [`codingProfiles.${kind}.triedAt`]: new Date(Date.now() - ms) } });

describe("linking", () => {
  test("GitHub: own repositories only, and nothing counts until it's proven", async () => {
    const r = await put("/profiles/github", { username: "octo-student" }, me.token);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const p = r.body.profiles.github.profile;
    assert.equal(p.username, "Octo-Student");
    assert.deepEqual([p.stats.repos, p.stats.activeRepos, p.stats.stars, p.stats.activeDays, p.stats.languages], [2, 1, 3, 1, [{ name: "Python", repos: 2 }]]);
    assert.equal(p.verified, false);
    assert.equal(computeMetrics(await doc()).metrics.portfolioScore, 0);

    const early = await post("/profiles/github/verify", {}, me.token);
    assert.equal(early.status, 400);
    ghUser.bio = `Student | ${p.code}`;
    const ok = await post("/profiles/github/verify", {}, me.token);
    assert.equal(ok.body.profiles.github.profile.verified, true);
    assert.equal(computeMetrics(await doc()).metrics.portfolioScore, 4);
  });
  test("signing in with that GitHub account is proof enough", async () => {
    await User.updateOne({ _id: me.id }, { "providers.github": "42" });
    const r = await put("/profiles/github", { username: "octo-student" }, me.token);
    assert.deepEqual([r.body.profiles.github.profile.verified, r.body.profiles.github.profile.proof], [true, "sign-in"]);
  });
  test("Codeforces: distinct solved problems, and a proven rating raises coding but never lowers it", async () => {
    const r = await put("/profiles/codeforces", { username: "octo_cf" }, me.token);
    const p = r.body.profiles.codeforces.profile;
    assert.deepEqual([p.username, p.stats.solved, p.stats.maxRating], ["Octo_CF", 2, 1400]);
    cfUser.organization = p.code;
    await post("/profiles/codeforces/verify", {}, me.token);
    const u = await doc();
    assert.equal(computeMetrics(u).metrics.codingScore, 32); // 40% of (1400 - 600) / 10
    u.activities.push({ kind: "coding", title: "x", score: 95 });
    assert.equal(computeMetrics(u).metrics.codingScore, 95);
    // Numbers that couldn't be refreshed for a month stop counting
    u.activities = [];
    u.codingProfiles = { codeforces: { ...u.codingProfiles.codeforces, syncedAt: new Date(Date.now() - STALE_AFTER - 1) } };
    assert.equal(computeMetrics(u).metrics.codingScore, 0);
  });
  test("LeetCode is only a link: nothing is requested from it", async () => {
    const before = calls;
    const r = await put("/profiles/leetcode", { username: "octo_lc" }, me.token);
    assert.equal(r.body.profiles.leetcode.profile.url, "https://leetcode.com/u/octo_lc/");
    assert.equal(calls, before);
    assert.equal((await post("/profiles/leetcode/sync", {}, me.token)).status, 400);
  });
  test("bad names, unknown accounts, outages and switched-off sites are explained", async () => {
    assert.equal((await put("/profiles/github", { username: "https://github.com/x" }, me.token)).status, 400);
    assert.equal((await put("/profiles/github", { username: "nobody-here" }, me.token)).status, 404);
    assert.equal((await put("/profiles/codeforces", { username: "nobody_here" }, me.token)).status, 404);
    assert.equal((await put("/profiles/__proto__", { username: "x" }, me.token)).status, 404);
    down = true;
    assert.equal((await put("/profiles/codeforces", { username: "octo_cf" }, me.token)).status, 503);
    process.env.PROFILE_SYNC = "none";
    assert.equal((await put("/profiles/codeforces", { username: "octo_cf" }, me.token)).status, 503);
    delete process.env.PROFILE_SYNC;
  });
  test("the same account can't prove two students", async () => {
    const link = async (token) => {
      const r = await put("/profiles/github", { username: "octo-student" }, token);
      ghUser.bio = r.body.profiles.github.profile.code;
      return post("/profiles/github/verify", {}, token);
    };
    await link(me.token);
    const other = await signUp(`Other ${n}`);
    await link(other.token);
    assert.equal((await doc()).codingProfiles.github.verified, false);
  });
});

describe("refreshing", () => {
  test("on request, once in 10 minutes; a failure keeps the older numbers", async () => {
    await put("/profiles/github", { username: "octo-student" }, me.token);
    assert.equal((await post("/profiles/github/sync", {}, me.token)).status, 429);
    await rewind("github", 11 * 60_000);
    down = true;
    const p = (await post("/profiles/github/sync", {}, me.token)).body.profiles.github.profile;
    assert.equal(p.stats.repos, 2);
    assert.match(p.error, /isn't answering/);
  });
  test("a username taken over by someone else loses its proof", async () => {
    const r = await put("/profiles/github", { username: "octo-student" }, me.token);
    ghUser.bio = r.body.profiles.github.profile.code;
    await post("/profiles/github/verify", {}, me.token);
    ghUser.id = 77;
    await rewind("github", 21 * 36e5);
    await syncProfiles();
    const p = (await doc()).codingProfiles.github;
    assert.deepEqual([p.verified, p.stats], [false, null]);
  });
  test("the daily job refreshes what's due and stops when a site is down", async () => {
    await User.updateMany({}, { $unset: { codingProfiles: 1 } });
    await put("/profiles/codeforces", { username: "octo_cf" }, me.token);
    const cf = async () => (await syncProfiles()).profiles.find((p) => p.kind === "codeforces");
    assert.equal((await cf()).due, 0);
    await rewind("codeforces", 21 * 36e5);
    assert.deepEqual(await cf(), { kind: "codeforces", due: 1, synced: 1 });
    await rewind("codeforces", 21 * 36e5);
    down = true;
    assert.match((await cf()).error, /503/);
  });
});

test("recruiters see proven profiles only when the student chose to be visible; export and unlink work", async () => {
  const r = await put("/profiles/github", { username: "octo-student" }, me.token);
  await put("/profiles/leetcode", { username: "octo_lc" }, me.token);
  const rec = await signUp(`Recruiter ${n}`, { role: "recruiter" });
  await put("/account/settings", { openToRecruiters: true }, me.token);
  const seen = async () => (await get(`/recruiter/candidates/${me.id}`, rec.token)).body.candidate.profiles;
  assert.deepEqual((await seen()).map((p) => p.kind), ["leetcode"], "an unproven GitHub account isn't shown");
  ghUser.bio = r.body.profiles.github.profile.code;
  await post("/profiles/github/verify", {}, me.token);
  const profiles = await seen();
  assert.deepEqual(profiles.map((p) => [p.kind, p.verified]), [["github", true], ["leetcode", false]]);
  assert.ok(!JSON.stringify(profiles).includes("pf-"), "the code stays private");

  // Someone who applied but isn't visible shares scores, not profiles
  const { recruiterProfiles } = await import("../src/services/profiles.js");
  const u = await doc();
  u.openToRecruiters = false;
  assert.deepEqual(recruiterProfiles(u), []);

  assert.equal((await get("/auth/me", me.token)).body.user.codingProfiles, undefined);
  assert.equal((await get("/account/export", me.token)).body.codingProfiles.github.username, "Octo-Student");
  const gone = await del("/profiles/github", undefined, me.token);
  assert.equal(gone.body.profiles.github.profile, null);
  assert.equal((await doc()).codingProfiles.github, undefined);
  assert.equal((await get("/profiles", rec.token)).status, 403);
});
