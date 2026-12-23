// Load test for the jobs endpoints and live updates. Results and how to read them: docs/PERFORMANCE.md
//
//   npm run load-test --prefix server                        server and load on this machine, ~1 minute
//   node scripts/load-test.js serve                          only the server (PORT, MONGODB_URI), to run it
//   LOAD_URL=http://localhost:7099 node scripts/load-test.js elsewhere, e.g. in a small container
//
// Never aim this at the live site: it's a shared free server with rate limits.
import { fork } from "node:child_process";
import { once } from "node:events";
import http from "node:http";
import { fileURLToPath } from "node:url";

const PORT = Number(process.env.PORT || 7099);
const SOCKETS = Number(process.env.SOCKETS || 500);
const SECONDS = Number(process.env.SECONDS || 8);
const LISTINGS = 1000;
const CLASS = Number(process.env.CLASS || 60);

if (process.argv[2] === "serve") await serve();
else await measure();

async function serve() {
  process.env.JWT_SECRET ||= "load-test-only-secret-not-for-production-0000";
  process.env.LLM_PROVIDER = "none";
  process.env.LOG_LEVEL ||= "warn";
  const { connectDB } = await import("../src/db.js");
  const { seedDemo } = await import("../src/seed.js");
  const { createApp } = await import("../src/app.js");
  const { attachRealtime } = await import("../src/realtime.js");
  const { default: ExternalJob } = await import("../src/models/ExternalJob.js");
  const { default: FeedRun } = await import("../src/models/FeedRun.js");
  const { aggregateDemand } = await import("../src/services/skillDemand.js");
  await connectDB({ ephemeral: !process.env.MONGODB_URI });
  await seedDemo({ log: () => {} });
  const at = new Date();
  const roles = [["Frontend Developer", ["React", "JavaScript", "CSS", "Git"]], ["Backend Developer", ["Node.js", "SQL", "Docker", "AWS"]], ["Data Scientist", ["Python", "SQL", "Machine Learning"]]];
  await ExternalJob.deleteMany();
  await ExternalJob.insertMany(
    Array.from({ length: LISTINGS }, (_, i) => {
      const [role, skills] = roles[i % roles.length];
      return { source: i % 5 ? "arbeitnow" : "remotive", sourceId: `load-${i}`, title: `${role} ${i}`, company: `Company ${i % 200}`, location: "Berlin", remote: i % 3 === 0, type: "Full-time", role, skills, description: "What you will do in this role, in a few lines. ".repeat(10), url: "https://example.com/", fingerprint: `load-${i}`, postedAt: new Date(at - i * 6e5), fetchedAt: at };
    })
  );
  for (const id of ["remotive", "arbeitnow"]) await FeedRun.findByIdAndUpdate(id, { triedAt: at, okAt: at }, { upsert: true });
  await aggregateDemand();
  // A class of students with a term of practice behind them
  const { default: User } = await import("../src/models/User.js");
  const { signToken, csrfFor } = await import("../src/services/session.js");
  await User.deleteMany({ email: /@load\.test$/ });
  const cookies = [];
  for (let i = 0; i < CLASS; i++) {
    const activities = Array.from({ length: 150 }, (_, k) => ({ kind: ["coding", "mcq", "lesson"][k % 3], title: `Practice ${k}`, score: (i * 7 + k * 13) % 101, detail: { status: "correct", note: "x".repeat(200) } }));
    const u = await User.create({ name: `Load ${i}`, email: `load${i}@load.test`, passwordHash: "x", role: "student", targetRole: roles[i % 3][0], resume: { personal: { name: `Load ${i}` }, skills: roles[i % 3][1].slice(0, 1 + (i % 4)) }, activities });
    const token = signToken(u);
    cookies.push(`pf_session=${token}; pf_csrf=${csrfFor(token)}`);
  }
  const app = createApp({ rateLimits: false });
  const server = http.createServer((req, res) => {
    if (req.url === "/__load") return res.end(String(process.memoryUsage().rss));
    if (req.url === "/__class") return res.end(JSON.stringify(cookies));
    app(req, res);
  });
  server.keepAliveTimeout = 120_000; // as in src/index.js
  await attachRealtime(server);
  server.listen(PORT, () => console.log(`load-test server ready on ${PORT}`));
}

async function measure() {
  const { default: autocannon } = await import("autocannon");
  const { io } = await import("socket.io-client");
  const url = process.env.LOAD_URL || `http://127.0.0.1:${PORT}`;
  const child = process.env.LOAD_URL ? null : fork(fileURLToPath(import.meta.url), ["serve"]);
  try {
    if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error("Only local servers can be load-tested.");
    for (let i = 0; !(await fetch(`${url}/api/health`).then((r) => r.ok, () => false)); i++) {
      if (i > 240) throw new Error("The server didn't start");
      await wait(500);
    }

    const signIn = async (first, role = "student") => {
      const res = await fetch(`${url}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: `${first}@demo.pathfinder.local`, password: "demo1234", role }) });
      if (!res.ok) throw new Error(`Sign-in answered ${res.status}`);
      const cookies = res.headers.getSetCookie().map((c) => c.split(";")[0]);
      return { Cookie: cookies.join("; "), "X-CSRF-Token": cookies.find((c) => c.startsWith("pf_csrf="))?.slice(8) || "" };
    };
    const names = ["arjun", "priya", "rohan", "sneha", "vikram"];
    const students = [];
    for (const n of names) students.push(await signIn(n));
    const recruiter = await signIn("recruiter", "recruiter");
    const memory = async () => Math.round(Number(await fetch(`${url}/__load`).then((r) => r.text())) / 1048576);

    const cannon = async (title, path, headers, connections) => {
      await fetch(url + path, { headers }).then((r) => r.arrayBuffer()); // caches filled, as in normal use
      const r = await autocannon({ url: url + path, headers, connections, duration: SECONDS });
      return { title, connections, "requests/s": Math.round(r.requests.average), "median ms": r.latency.p50, "p97.5 ms": r.latency.p97_5, "p99 ms": r.latency.p99, failed: r.non2xx + r.errors + r.timeouts };
    };
    const connections = Number(process.env.CONNECTIONS || 50);
    const rows = [
      await cannon("Live listings, public", "/api/market/jobs", {}, connections),
      await cannon("Live listings, filtered", "/api/market/jobs?q=react&remote=1", {}, connections),
      await cannon("Skill demand", "/api/market/demand", {}, connections),
      await cannon("Jobs ranked for a student", "/api/jobs", students[0], connections),
    ];
    console.table(rows);

    // A whole class opens Jobs in the same second, twice, while someone else uses the site.
    // Browsers wait and try again when the server says it's busy, so this does too.
    const cls = await fetch(`${url}/__class`).then((r) => r.json());
    const visit = async (cookie, started) => {
      for (let tries = 0; ; tries++) {
        const r = await fetch(`${url}/api/jobs`, { headers: { Cookie: cookie } }).catch(() => null);
        if (!r) {
          dropped++;
          await wait(500);
          continue;
        }
        await r.arrayBuffer();
        if (r.ok) return { ms: performance.now() - started, tries };
        if (r.status !== 503 || tries > 60) return { ms: null, tries };
        await wait(Number(r.headers.get("retry-after") || 1) * 1000 * (0.5 + Math.random() / 2));
      }
    };
    let dropped = 0;
    const crowd = [];
    for (const title of ["First visit", "Coming back"]) {
      const others = [];
      let on = true;
      const bystander = (async () => {
        while (on) {
          const t = performance.now();
          await fetch(`${url}/api/market/jobs`).then((r) => r.arrayBuffer());
          others.push(performance.now() - t);
          await wait(100);
        }
      })();
      const t = performance.now();
      const visits = await Promise.all(cls.map((c) => visit(c, t)));
      on = false;
      await bystander;
      const done = visits.filter((v) => v.ms !== null).map((v) => v.ms);
      crowd.push({ [`${cls.length} students at once`]: title, "median (ms)": p(done, 0.5), "last one (ms)": p(done, 1), "asked to wait": visits.filter((v) => v.tries).length, failed: visits.length - done.length, "connections dropped": dropped, "someone else's page, slowest (ms)": p(others, 1) });
    }
    console.table(crowd);

    // Live updates: many open tabs, then one recruiter moves one student again and again
    const before = await memory();
    const started = performance.now();
    const sockets = [];
    for (let i = 0; i < SOCKETS; i += 50)
      sockets.push(...(await Promise.all(Array.from({ length: Math.min(50, SOCKETS - i) }, async (_, k) => {
        const s = io(url, { path: "/api/socket", transports: ["websocket"], extraHeaders: { Cookie: students[(i + k) % names.length].Cookie }, forceNew: true, reconnection: false, timeout: 60_000 });
        await new Promise((ok, fail) => s.once("connect", ok).once("connect_error", fail));
        return s;
      }))));
    const connected = performance.now() - started;
    const after = await memory();
    const arjuns = sockets.filter((_, i) => i % names.length === 0);
    const { candidates } = await fetch(`${url}/api/recruiter/candidates?limit=50`, { headers: recruiter }).then((r) => r.json());
    const arjun = candidates.find((c) => c.name.startsWith("Arjun"));
    const first = [], last = [], replies = [];
    let missed = 0;
    for (let i = 0; i < 24; i++) {
      const t = performance.now();
      const heard = Promise.all(arjuns.map((s) => Promise.race([once(s, "notification").then(() => performance.now() - t), wait(5000).then(() => null)])));
      const res = await fetch(`${url}/api/recruiter/pipeline/${arjun.id || arjun._id}`, { method: "PATCH", headers: { "Content-Type": "application/json", ...recruiter }, body: JSON.stringify({ status: i % 2 ? "shortlisted" : "hired" }) });
      if (!res.ok) throw new Error(`Moving a candidate answered ${res.status}: ${await res.text()}`);
      replies.push(performance.now() - t);
      const times = (await heard).filter((x) => x !== null);
      missed += arjuns.length - times.length;
      if (!times.length) throw new Error("No tab heard about the change");
      first.push(Math.min(...times));
      last.push(Math.max(...times));
    }
    console.table({
      "connections open": sockets.filter((s) => s.connected).length,
      "time to connect them all (ms)": Math.round(connected),
      "memory before / after (MB)": `${before} / ${after}`,
      "tabs told per change": arjuns.length,
      "recruiter's click to the student's first tab, median (ms)": p(first, 0.5),
      "recruiter's click to the student's last tab, median (ms)": p(last, 0.5),
      "recruiter's click to the student's last tab, p95 (ms)": p(last, 0.95),
      "recruiter's own reply, median (ms)": p(replies, 0.5),
      "events missed": missed,
    });
    sockets.forEach((s) => s.disconnect());
  } finally {
    child?.kill();
  }
  process.exit(0);
}

/** The value that a share `q` of the list is below, e.g. 0.5 for the median */
function p(list, q) {
  return Math.round(list.sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * q))] * 10) / 10;
}
function wait(ms) {
  return new Promise((r) => setTimeout(r, ms));
}
