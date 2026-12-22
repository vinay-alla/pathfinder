// Running the site: logs, error reports, health, usage counts, data sources.
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import zlib from "node:zlib";
import express from "express";
import { apiUrl, get, post, signUp, startApi } from "./harness.js";

const { default: User } = await import("../src/models/User.js");
const { default: UsageCount } = await import("../src/models/UsageCount.js");
const { default: FeedRun } = await import("../src/models/FeedRun.js");
const { default: JobRun } = await import("../src/models/JobRun.js");
const { createLogger, log, requestLog } = await import("../src/services/log.js");
const { browserReportOrigin, flushReports, mask, reportError, scrub, startMonitoring } = await import("../src/services/monitoring.js");
const { featureName, flushUsage, pageName } = await import("../src/services/usage.js");
const { forgetFeedHealth } = await import("../src/services/health.js");
const { generateJSON, llmHealth, resetLlmStats } = await import("../src/services/llm/index.js");

let admin, student;
startApi(async () => {
  process.env.JOB_FEEDS = "none";
  student = await signUp("Counted Student");
  admin = await signUp("Site Admin");
  await User.updateOne({ email: admin.email }, { role: "admin" });
});

describe("logs", () => {
  test("each request gets an id, shared by its log lines and the reply, and no private data is logged", async () => {
    const lines = [];
    const logger = createLogger({ write: (l) => lines.push(JSON.parse(l)) });
    logger.level = "info";
    const app = express();
    app.use(requestLog(logger));
    app.get("/api/thing", async (_req, res) => {
      await new Promise((r) => setTimeout(r, 5));
      logger.info("inside");
      res.json({});
    });
    const server = app.listen(0);
    try {
      const url = `http://127.0.0.1:${server.address().port}/api/thing?token=SECRET123`;
      const [a, b] = await Promise.all([fetch(url, { headers: { Cookie: "pf_session=COOKIE" } }), fetch(url)]);
      await new Promise((r) => setTimeout(r, 30));
      for (const res of [a, b]) {
        const mine = lines.filter((l) => l.req === res.headers.get("x-request-id"));
        assert.deepEqual(mine.map((l) => l.msg), ["inside", "request"]);
        assert.deepEqual([mine[1].method, mine[1].path, mine[1].status], ["GET", "/api/thing", 200]);
      }
      assert.doesNotMatch(JSON.stringify(lines), /SECRET123|COOKIE/);
    } finally {
      server.close();
    }
  });
  test("API replies carry the id", async () => {
    assert.match((await fetch(`${apiUrl()}/health`)).headers.get("x-request-id"), /^[\w-]{36}$/);
  });
  test("tests stay quiet", () => assert.equal(log.level, "silent"));
});

describe("error reports", () => {
  test("personal and secret text is masked", () => {
    const out = mask('dup key { email: "asha.r+1@mail.example.com" } at mongodb+srv://user:pw@host/db call +91 98765 43210 token=abc123 /reset?token=zzz eyJhbGciOi.eyJpZCI6.sig');
    assert.doesNotMatch(out, /asha|pw@|98765|abc123|zzz|eyJ/);
  });
  test("a report keeps the error and drops everything about the person", () => {
    const out = scrub({
      event_id: "1", level: "error", server_name: "host", user: { id: "u1", email: "a@b.dev" }, breadcrumbs: [{ message: "a@b.dev" }], extra: { body: "resume" },
      request: { url: "/x?token=1", headers: { cookie: "pf_session=1" }, data: "resume" },
      exception: { values: [{ type: "Error", value: "no a@b.dev", stacktrace: { frames: [{ filename: "app.js", lineno: 3, vars: { password: "hunter2" } }] } }] },
    });
    assert.deepEqual(Object.keys(out).filter((k) => ["user", "request", "breadcrumbs", "extra", "server_name"].includes(k)), []);
    assert.doesNotMatch(JSON.stringify(out), /a@b\.dev|hunter2|resume|pf_session/);
    assert.equal(out.exception.values[0].stacktrace.frames[0].lineno, 3);
  });
  test("off without SENTRY_DSN; with it, what is really sent is clean", async () => {
    delete process.env.SENTRY_DSN;
    assert.equal(await startMonitoring(), false);
    reportError(new Error("goes nowhere"));

    const sent = [];
    const inbox = http.createServer((req, res) => {
      const parts = [];
      req.on("data", (d) => parts.push(d)).on("end", () => {
        const body = Buffer.concat(parts);
        sent.push((req.headers["content-encoding"] === "gzip" ? zlib.gunzipSync(body) : body).toString());
        res.end("{}");
      });
    }).listen(0);
    after(() => inbox.close());
    process.env.SENTRY_DSN = `http://publickey@127.0.0.1:${inbox.address().port}/1`;
    try {
      assert.equal(await startMonitoring(), true);
      reportError(new Error(`Could not save ${["asha", "example.com"].join("@")}`), { message: "request failed", path: "/api/resume", requestId: "req-1" });
      await flushReports();
      const all = sent.join("\n");
      assert.match(all, /Could not save \[email\]/);
      assert.match(all, /"path":"\/api\/resume"/);
      assert.match(all, /"infer_ip":"never"/);
      assert.doesNotMatch(all, /"infer_ip":"auto"/);
      assert.match(all, /operations\.test\.js/); // the stack
      assert.doesNotMatch(all, /asha@example|"user":|"ip_address"|"server_name"/);
    } finally {
      delete process.env.SENTRY_DSN;
    }
  });
  test("the browser may only report to the address it was built with", () => {
    assert.equal(browserReportOrigin("https://abc@o1.ingest.de.sentry.io/2"), "https://o1.ingest.de.sentry.io");
    assert.equal(browserReportOrigin("nonsense"), null);
    assert.equal(browserReportOrigin(""), null);
  });
});

describe("health", () => {
  test("reports each part, and a quiet feed doesn't make the site unhealthy", async () => {
    delete process.env.JOB_FEEDS;
    forgetFeedHealth();
    const never = await get("/health");
    assert.equal(never.status, 200);
    assert.deepEqual([never.body.db, never.body.realtime, never.body.llm.status, never.body.jobs.status], ["connected", "on", "off", "never"]);
    await FeedRun.create({ _id: "remotive", okAt: new Date(Date.now() - 3 * 864e5), triedAt: new Date(), error: "remotive answered 500" });
    forgetFeedHealth();
    const stale = (await get("/health")).body;
    assert.deepEqual([stale.ok, stale.jobs.status], [true, "stale"]);
    process.env.JOB_FEEDS = "none";
    forgetFeedHealth();
    assert.equal((await get("/health")).body.jobs.status, "off");
  });
  test("the AI's status follows its last call", async () => {
    resetLlmStats();
    process.env.LLM_PROVIDER = "gemini";
    process.env.GEMINI_API_KEY = "test";
    const provider = (reply) => ({ name: "gemini", complete: async () => reply() });
    try {
      assert.equal(llmHealth().status, "idle");
      await generateJSON("x", () => ({ a: 1 }), { provider: provider(() => { throw new Error("bad key"); }) });
      assert.equal(llmHealth().status, "failing");
      await new Promise((r) => setTimeout(r, 5));
      await generateJSON("x", () => ({ a: 1 }), { provider: provider(() => '{"a":2}') });
      assert.equal(llmHealth().status, "ok");
    } finally {
      process.env.LLM_PROVIDER = "none";
      delete process.env.GEMINI_API_KEY;
    }
  });
});

describe("usage counts", () => {
  test("only known names can be stored", () => {
    assert.equal(pageName("/app/jobs/"), "/app/jobs");
    assert.equal(pageName("/app/learn/2/5"), "/app/learn/lesson");
    assert.equal(pageName("/app/candidates/6720aa"), "/app/candidate");
    for (const p of ["/reset-password", "/app/admin", "/asha@example.com", "/app/jobs?x=1", null, {}, "x".repeat(300)]) assert.equal(pageName(p), null);
    assert.equal(featureName("POST", "/api/resume/score"), "ATS scan");
    assert.equal(featureName("GET", "/api/resume/score"), null);
  });
  test("views and features become daily totals with no trace of who", async () => {
    await flushUsage(); // earlier sign-ups
    await UsageCount.deleteMany();
    const view = (path, token, headers = {}) => fetch(`${apiUrl()}/usage/view`, { method: "POST", headers: { "Content-Type": "application/json", ...(token && { Cookie: `pf_session=${token}` }), ...headers }, body: JSON.stringify({ path }) });
    assert.equal((await view("/app/jobs", student.token)).status, 204);
    await view("/app/jobs", student.token);
    await view("/");
    await view("/", null, { "Sec-GPC": "1" });
    await view("/", null, { DNT: "1" });
    await view("/nope");
    await post("/resume/score", {}, student.token);
    await post("/resume/score", {}); // refused, so not used
    await flushUsage();
    const rows = await UsageCount.find().sort({ kind: 1, name: 1 }).lean();
    assert.deepEqual(rows.map((r) => [r.kind, r.name, r.role, r.demo, r.n]), [
      ["feature", "ATS scan", "student", false, 1],
      ["view", "/", "visitor", false, 1],
      ["view", "/app/jobs", "student", false, 2],
    ]);
    assert.deepEqual(Object.keys(rows[0]).sort(), ["_id", "day", "demo", "expireAt", "kind", "n", "name", "role"]);
  });
  test("the admin sees them; nobody else does", async () => {
    assert.equal((await get("/admin/usage", student.token)).status, 403);
    const r = (await get("/admin/usage?days=7", admin.token)).body;
    assert.equal(r.days.length, 7);
    assert.equal(r.days.at(-1).views, 3);
    assert.deepEqual(r.pages[0], { name: "/app/jobs", n: 2 });
  });
});

describe("data sources", () => {
  test("shows each source's last result and its limit", async () => {
    await FeedRun.deleteMany();
    await FeedRun.create({ _id: "remotive", triedAt: new Date(), okAt: new Date(), fetched: 30, kept: 20, added: 5, runs: 4, failures: 1 });
    assert.equal((await get("/admin/sources", student.token)).status, 403);
    const { body } = await get("/admin/sources", admin.token);
    const remotive = body.feeds.find((f) => f.id === "remotive");
    assert.deepEqual([remotive.enabled, remotive.last, remotive.runs, remotive.failures], [false, { fetched: 30, kept: 20, added: 5 }, 4, 1]);
    assert.ok(new Date(remotive.nextAt) > new Date(Date.now() + 5 * 36e5));
    assert.deepEqual(body.profiles.map((p) => p.id), ["github", "codeforces"]);
    assert.deepEqual(body.jobs.map((j) => j.id), ["refreshJobs", "aggregateDemand", "syncProfiles"]);
  });
  test("'refresh now' runs the job once, and says when it's already running", async () => {
    assert.equal((await post("/admin/jobs/refreshJobs/run", {}, student.token)).status, 403);
    assert.equal((await post("/admin/jobs/constructor/run", {}, admin.token)).status, 404);
    const r = await post("/admin/jobs/refreshJobs/run", {}, admin.token);
    assert.deepEqual([r.status, r.body.ok], [200, true]);
    assert.equal(r.body.sources.jobs[0].trigger, "admin");
    await JobRun.updateOne({ _id: "refreshJobs" }, { $set: { lockedUntil: new Date(Date.now() + 60_000) } });
    assert.equal((await post("/admin/jobs/refreshJobs/run", {}, admin.token)).status, 409);
  });
});
