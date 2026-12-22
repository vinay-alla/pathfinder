// Live job listings: the HTTP client, the adapters, saving, the pages that show them, alerts and
// the scheduled-job endpoint. All HTTP is mocked.
import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { apiUrl, get, post, put, signUp, startApi } from "./harness.js";
import { arbeitnowReply, remotiveReply } from "./fixtures/feeds.js";

const { default: ExternalJob } = await import("../src/models/ExternalJob.js");
const { default: FeedRun } = await import("../src/models/FeedRun.js");
const { default: JobRun } = await import("../src/models/JobRun.js");
const { default: User } = await import("../src/models/User.js");
const { getJSON, resetBreakers } = await import("../src/services/http.js");
const { clearMarketCache, refreshFeeds } = await import("../src/services/jobFeeds/index.js");
const { jobType, languageOf, linkTo, plain, salaryRange } = await import("../src/services/jobFeeds/text.js");
const { extractSkills, roleOf } = await import("../src/services/skills.js");
const { alertStudents, refreshJobs } = await import("../src/services/refreshJobs.js");
const { runDueJobs, runJob } = await import("../src/services/scheduler.js");

startApi();

const realFetch = globalThis.fetch;
let calls = [];
let answer = {}; // host -> reply, function, or status number
globalThis.fetch = async (url, opts) => {
  const { hostname } = new URL(url);
  if (hostname === "127.0.0.1") return realFetch(url, opts);
  calls.push(String(url));
  let a = answer[hostname.replace(/^www\./, "")];
  if (typeof a === "function") a = await a(url, opts);
  if (a === undefined) throw new TypeError("fetch failed");
  return typeof a === "number" ? new Response("no", { status: a }) : Response.json(a);
};
after(() => (globalThis.fetch = realFetch));

beforeEach(async () => {
  calls = [];
  answer = { "remotive.com": remotiveReply(), "arbeitnow.com": arbeitnowReply() };
  delete process.env.JOB_FEEDS;
  resetBreakers();
  clearMarketCache();
  await Promise.all([ExternalJob.deleteMany(), FeedRun.deleteMany(), JobRun.deleteMany()]);
});

describe("calling outside services", () => {
  const url = "https://svc.test/x";
  test("server errors are retried; refusals aren't", async () => {
    const replies = [500, 503, { ok: 1 }];
    answer["svc.test"] = () => replies.shift();
    assert.deepEqual(await getJSON("svc", url, { pause: 1 }), { ok: 1 });
    assert.equal(calls.length, 3);
    answer["svc.test"] = 403;
    await assert.rejects(getJSON("svc", url, { pause: 1 }), (e) => e.status === 403);
    assert.equal(calls.length, 4);
  });
  test("after repeated failures the service is left alone; hitting a rate limit does that at once", async () => {
    await assert.rejects(getJSON("svc", url, { pause: 1 }), /couldn't be reached/);
    const before = calls.length;
    await assert.rejects(getJSON("svc", url, { pause: 1 }), /left alone/);
    assert.equal(calls.length, before);
    answer["svc.test"] = 429;
    await assert.rejects(getJSON("other", url, { pause: 1 }), /429/);
    await assert.rejects(getJSON("other", url, { pause: 1 }), /left alone/);
  });
  test("a slow service is given up on", async () => {
    answer["svc.test"] = (_u, { signal }) => new Promise((_r, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
    await assert.rejects(getJSON("slow", url, { retries: 0, timeout: 30 }), /took longer/);
  });
});

describe("reading adverts", () => {
  test("text, links, types, pay and language", () => {
    assert.equal(plain("<p>A &amp; B&nbsp;&#8211; c</p><script>x()</script>"), "A & B – c");
    assert.equal(linkTo("remotive.com", "https://remotive.com.evil.io/x"), null);
    assert.equal(linkTo("remotive.com", "javascript:alert(1)"), null);
    assert.equal(jobType("full_time"), "Full-time");
    assert.equal(jobType(["Werkstudent"]), "Part-time");
    assert.equal(jobType(["Praktikum"]), "Internship");
    assert.equal(languageOf("Wir suchen dich für unser Team und die Kunden"), "de");
    assert.deepEqual(salaryRange("$57K - $67K"), { min: 57000, max: 67000, currency: "USD", period: "year" });
    assert.deepEqual(salaryRange("$3.5k–$5k/month"), { min: 3500, max: 5000, currency: "USD", period: "month" });
    assert.deepEqual(salaryRange("$14 - $20/hour"), { min: 14, max: 20, currency: "USD", period: "hour" });
    assert.equal(salaryRange("Competitive"), null);
  });
  test("skills need the technology, not the everyday word", () => {
    assert.deepEqual(extractSkills("We react quickly, excel at our work and express ourselves in JavaScript"), ["JavaScript"]);
    const found = extractSkills("ReactJS, NodeJS and Express, Postgres, k8s, RESTful APIs, CI / CD, C++, GitHub");
    for (const s of ["React", "Node.js", "Express", "PostgreSQL", "Kubernetes", "REST API", "CI/CD", "C++"]) assert.ok(found.includes(s), s);
    assert.ok(!found.includes("Git") && !found.includes("Java"));
  });
  test("titles map to the right target role", () => {
    const cases = {
      "Senior React Full-stack Developer": "Full Stack Developer",
      "Java Developer (m/w/d)": "Backend Developer",
      "Senior Data Engineer - Modern Data Platform & AI": "Data Engineer",
      "Site Reliability Engineer": "Site Reliability Engineer (SRE)",
      "Applied AI Engineer – Agentic AI": "Generative AI / LLM Engineer",
      "Android Developer": "Mobile App Developer (Android / iOS)",
      "SAP FI/CO Berater": "SAP Consultant",
      "UX/UI Designer": "UI / UX Designer",
      "SOC Analyst": "Security Analyst (SOC)",
      "Software Developer": "Software Engineer",
      "Account Executive": "",
      "Customer Support Agent": "",
    };
    for (const [title, role] of Object.entries(cases)) assert.equal(roleOf(title), role, title);
  });
});

describe("refreshing", () => {
  test("saves clean, relevant, distinct listings and records the run", async () => {
    const r = await refreshFeeds();
    const jobs = await ExternalJob.find().sort({ title: 1 }).lean();
    assert.deepEqual(jobs.map((j) => `${j.source}:${j.title}`), ["arbeitnow:Data Engineer (m/w/d)", "remotive:Junior React Developer", "arbeitnow:Softwareentwickler (m/w/d)"]);
    const react = jobs[1];
    assert.equal(react.company, "Lumen & Co");
    assert.equal(react.role, "Frontend Developer");
    assert.equal(react.salary.max, 45000);
    assert.ok(!/alert|</.test(react.description));
    assert.equal(jobs[2].lang, "de");
    assert.deepEqual(r.map((x) => [x.source, x.fetched, x.kept, x.added.length]), [["remotive", 3, 1, 1], ["arbeitnow", 6, 2, 2]]);
    assert.ok((await FeedRun.findById("remotive")).okAt);
  });
  test("a source isn't asked again before its limit allows", async () => {
    await refreshFeeds();
    const n = calls.length;
    const again = await refreshFeeds();
    assert.equal(calls.length, n);
    assert.ok(again.every((x) => x.skipped && x.nextAt > new Date()));
  });
  test("listings that Remotive has closed go away; a repeat run adds nothing new", async () => {
    await refreshFeeds();
    await FeedRun.updateMany({}, { triedAt: new Date(0) });
    answer["remotive.com"] = { jobs: [{ ...remotiveReply().jobs[0], id: 999, title: "Junior Python Developer", description: "Python, SQL and Docker" }] };
    const r = await refreshFeeds();
    assert.deepEqual(r.map((x) => x.added.length), [1, 1], "the React job is free to come from Arbeitnow now");
    assert.equal(await ExternalJob.countDocuments({ sourceId: "101" }), 0);
  });
  test("one source failing leaves the other working and the old listings in place", async () => {
    await refreshFeeds();
    await FeedRun.updateMany({}, { triedAt: new Date(0) });
    answer["remotive.com"] = 403;
    const r = await refreshFeeds();
    assert.match(r[0].error, /403/);
    assert.equal(r[1].error, undefined);
    assert.equal(await ExternalJob.countDocuments({ source: "remotive" }), 1);
    const { market } = (await get("/market/jobs")).body;
    assert.equal(market.sources[0].failing, true);
    assert.ok(market.sources[0].updatedAt);
  });
  test("old listings expire through a TTL index, and a listing can't be stored twice", async () => {
    await ExternalJob.init();
    const idx = await ExternalJob.collection.indexes();
    assert.equal(idx.find((i) => i.key.postedAt)?.expireAfterSeconds, 30 * 86400);
    assert.equal(idx.find((i) => i.key.source && i.key.sourceId)?.unique, true);
  });
});

describe("showing them", () => {
  test("the public page needs no account and names each source", async () => {
    await refreshFeeds();
    const r = (await get("/market/jobs?days=7")).body;
    assert.equal(r.total, 3);
    const j = r.jobs.find((x) => x.source === "remotive");
    assert.equal(j.sourceName, "Remotive");
    assert.match(j.url, /^https:\/\/remotive\.com\//);
    assert.equal(r.market.stale, false);
    assert.equal((await get("/market/jobs?remote=1")).body.total, 1);
    assert.equal((await get("/market/jobs?english=1&location=berlin")).body.total, 1);
    assert.equal((await get("/market/jobs?source=arbeitnow&q=airflow")).body.total, 1);
  });
  test("with every feed off the page says so instead of failing", async () => {
    await refreshFeeds();
    process.env.JOB_FEEDS = "none";
    clearMarketCache();
    const r = (await get("/market/jobs")).body;
    assert.deepEqual([r.total, r.market.sources.length, r.market.updatedAt, r.market.stale], [0, 0, null, true]);
  });
  test("students see both kinds of job ranked together, and can filter by source", async () => {
    const recruiter = await signUp("Feed Recruiter", { role: "recruiter" });
    await post("/recruiter/jobs", { title: "Platform React Dev", skills: ["React"], location: "Pune" }, recruiter.token);
    await refreshFeeds();
    const s = await signUp("Feed Student");
    await User.updateOne({ _id: s.id }, { targetRole: "Frontend Developer", resume: { skills: ["React", "JavaScript", "HTML", "CSS", "Git"] } });
    const all = (await get("/jobs", s.token)).body;
    assert.deepEqual([...new Set(all.jobs.map((j) => j.source))].sort(), ["arbeitnow", "platform", "remotive"]);
    assert.ok(all.jobs.every((j, i) => !i || all.jobs[i - 1].match.score >= j.match.score));
    assert.ok((await get("/jobs?source=platform", s.token)).body.jobs.every((j) => j.source === "platform"));
    assert.ok((await get("/jobs?source=market", s.token)).body.jobs.every((j) => j.source !== "platform" && j.url));
    const live = all.jobs.find((j) => j.source === "arbeitnow" && j.match.missing.length);
    assert.equal((await post(`/jobs/${live.id}/apply`, {}, s.token)).status, 404, "no in-app apply");
    assert.equal((await post(`/jobs/${live.id}/roadmap`, {}, s.token)).status, 201);
  });
});

describe("alerts", () => {
  const strong = { title: "Junior React Developer", company: "Lumen", source: "remotive", role: "Frontend Developer", skills: ["React", "CSS", "HTML"] };
  const ready = { targetRole: "Frontend Developer", resume: { skills: ["React", "CSS", "HTML"] } };
  test("strong matches alert a student once a day, unless switched off", async () => {
    await User.deleteMany({});
    const s = await signUp("Alert Asha");
    const off = await signUp("Quiet Qadir");
    const weak = await signUp("Weak Wasim");
    await User.updateMany({ _id: { $in: [s.id, off.id] } }, ready);
    await User.updateOne({ _id: weak.id }, { targetRole: "Data Analyst", resume: { skills: ["Excel"] } });
    assert.equal((await put("/account/settings", { jobAlerts: false }, off.token)).body.user.jobAlertsOff, true);
    assert.equal(await alertStudents([strong]), 1);
    assert.equal(await alertStudents([strong]), 0, "already told today");
    const n = (await get("/account/notifications", s.token)).body.items.find((i) => i.status === "market");
    assert.match(n.message, /1 new listing matches you\. Best: Junior React Developer at Lumen \(\d+%\)/);
    for (const u of [off, weak]) assert.ok(!(await get("/account/notifications", u.token)).body.items.some((i) => i.status === "market"));
  });
  test("a refresh alerts on new listings only, and never on senior roles", async () => {
    await User.deleteMany({});
    const s = await signUp("Refresh Ravi");
    await User.updateOne({ _id: s.id }, { targetRole: "Frontend Developer", resume: { skills: ["React", "JavaScript", "HTML", "CSS", "Git", "REST API"] } });
    answer["remotive.com"].jobs[0].title = "Senior React Developer";
    answer["arbeitnow.com"] = { data: [] };
    assert.equal((await refreshJobs()).alerted, 0);
    await Promise.all([ExternalJob.deleteMany(), FeedRun.deleteMany()]);
    answer["remotive.com"].jobs[0].title = "Junior React Developer";
    assert.equal((await refreshJobs()).alerted, 1);
  });
});

describe("scheduled jobs", () => {
  const call = (name, token) => realFetch(`${apiUrl()}/internal/jobs/${name}`, { method: "POST", headers: token ? { "x-internal-cron-token": token } : {} });
  const TOKEN = "a-long-enough-test-token-123";
  after(() => delete process.env.INTERNAL_CRON_TOKEN);
  test("the endpoint is closed until a token is set, and needs the right one", async () => {
    delete process.env.INTERNAL_CRON_TOKEN;
    assert.equal((await call("refreshJobs", "x")).status, 503);
    process.env.INTERNAL_CRON_TOKEN = TOKEN;
    assert.equal((await call("refreshJobs")).status, 401);
    assert.equal((await call("refreshJobs", "wrong")).status, 401);
    assert.equal((await call("constructor", TOKEN)).status, 404);
    const ok = await call("refreshJobs", TOKEN);
    assert.equal(ok.status, 200);
    assert.equal((await ok.json()).result.feeds[1].kept, 3 - 1);
  });
  test("two triggers at once run it once, and overdue jobs catch up", async () => {
    const both = await Promise.all([runJob("refreshJobs"), runJob("refreshJobs")]);
    assert.deepEqual(both.map((r) => !!r.busy).sort(), [false, true]);
    const n = calls.length;
    await runDueJobs();
    assert.equal(calls.length, n, "not due yet");
    await JobRun.updateMany({}, { startedAt: new Date(0) });
    await FeedRun.updateMany({}, { triedAt: new Date(0) });
    await runDueJobs();
    assert.ok(calls.length > n);
  });
});
