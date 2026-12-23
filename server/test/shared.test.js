// Running more than one copy of the server: with REDIS_URL they share a cache and live updates.
// Uses a stand-in Redis, or a real one if TEST_REDIS_URL is set (CI does both).
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { io } from "socket.io-client";
import { fakeRedis } from "./fixtures/fakeRedis.js";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const { bump, cacheStatus, closeCache, connectCache, read, remember, stamp, write } = await import("../src/services/cache.js");

describe("cache in memory, the default", () => {
  test("remembers for a while and asks once for a crowd", async () => {
    assert.equal(await connectCache(""), false);
    assert.equal(cacheStatus(), "memory");
    let made = 0;
    const make = async () => (await new Promise((r) => setTimeout(r, 20)), { n: ++made });
    const all = await Promise.all(Array.from({ length: 10 }, () => remember("crowd", 60, make)));
    assert.deepEqual([made, all[9]], [1, { n: 1 }]);
    await write("brief", 0.02, "x");
    assert.equal(await read("brief"), "x");
    await new Promise((r) => setTimeout(r, 40));
    assert.equal(await read("brief"), undefined);
  });
  test("a failure isn't remembered", async () => {
    await assert.rejects(remember("bad", 60, async () => Promise.reject(new Error("no"))), /no/);
    assert.equal(await remember("bad", 60, async () => "fine"), "fine");
  });
  test("bump changes a stamp", async () => {
    const before = await stamp("things");
    await bump("things");
    assert.notEqual(await stamp("things"), before);
  });
  test("an address nobody answers falls back to memory", async () => {
    assert.equal(await connectCache("redis://127.0.0.1:1"), false);
    assert.equal(cacheStatus(), "memory");
    assert.equal(await remember("alone", 60, async () => 5), 5);
  });
});

const REAL = process.env.TEST_REDIS_URL;
for (const [name, real] of [["a stand-in Redis", ""], ...(REAL ? [["a real Redis", REAL]] : [])])
  describe(`two copies of the server with ${name}`, () => {
    let fake, mongo, a, b;
    /** The server as `npm start` runs it */
    const start = async (port) => {
      const env = { ...process.env, PORT: port, REDIS_URL: real || fake.url, MONGODB_URI: mongo.getUri("shared"), JWT_SECRET: "test-secret-that-is-long-enough-for-production-checks", RECRUITER_SIGNUP_CODE: "test-code", LLM_PROVIDER: "none", SCHEDULER: "off", JOB_FEEDS: "none", LOG_LEVEL: "silent" };
      const child = fork(fileURLToPath(new URL("../src/index.js", import.meta.url)), { env, stdio: "ignore" });
      const url = `http://127.0.0.1:${port}`;
      for (let i = 0; !(await fetch(`${url}/api/health`).then((r) => r.ok, () => false)); i++) {
        if (i > 200 || child.exitCode !== null) throw new Error("The copy didn't start");
        await wait(100);
      }
      return { child, url };
    };
    const call = async (copy, method, path, body, cookie) => {
      const csrf = /pf_csrf=([^;]+)/.exec(cookie || "")?.[1];
      const res = await fetch(`${copy.url}/api${path}`, { method, headers: { "Content-Type": "application/json", ...(cookie && { Cookie: cookie, "X-CSRF-Token": csrf }) }, body: body && JSON.stringify(body) });
      const cookies = res.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
      return { status: res.status, body: await res.json(), cookie: cookies };
    };
    const register = async (copy, first, extra) => (await call(copy, "POST", "/auth/register", { name: first, email: `${first.toLowerCase()}${real ? 1 : 0}@test.dev`, password: "Passw0rd!", ...extra })).cookie;
    const tab = async (copy, cookie) => {
      const s = io(copy.url, { path: "/api/socket", transports: ["websocket"], reconnection: false, forceNew: true, extraHeaders: { Cookie: cookie } });
      await new Promise((ok, fail) => s.once("connect", ok).once("connect_error", fail));
      return s;
    };
    const heard = (s, event) => new Promise((ok, fail) => (s.once(event, () => ok(event)), setTimeout(fail, 5000, new Error(`no ${event}`)).unref()));

    before(async () => {
      const { MongoMemoryServer } = await import("mongodb-memory-server");
      fake = real ? null : await fakeRedis();
      mongo = await MongoMemoryServer.create({ binary: { version: "7.0.24" } });
      [a, b] = await Promise.all([start(real ? 5171 : 5161), start(real ? 5172 : 5162)]);
    });
    after(async () => {
      a?.child.kill();
      b?.child.kill();
      await fake?.stop();
      await mongo?.stop();
    });

    test("what one copy caches, another finds", async () => {
      assert.equal(await connectCache(real || fake.url), true);
      assert.equal(cacheStatus(), "redis");
      await write("k", 60, { skills: ["React"] });
      assert.deepEqual(await read("k"), { skills: ["React"] });
      if (fake) assert.equal(fake.data.get("pf:k"), '{"skills":["React"]}');
      await closeCache();
      assert.equal(await read("k"), undefined);
      assert.equal((await call(a, "GET", "/health")).body.cache, "redis");
    });
    test("a job posted on one copy shows at once on the other, and its applicant's tabs hear about it", async () => {
      const recruiter = await register(a, "Rita", { role: "recruiter", signupCode: "test-code" });
      const student = await register(b, "Sana", { openToRecruiters: true });
      await call(b, "PUT", "/resume", { resume: { personal: { name: "Sana" }, skills: ["React"], experience: [], projects: [], education: [], certifications: [] } }, student);
      assert.equal((await call(b, "GET", "/jobs", null, student)).body.total, 0);
      const { job } = (await call(a, "POST", "/recruiter/jobs", { title: "Dev", skills: ["React"] }, recruiter)).body;
      assert.equal((await call(b, "GET", "/jobs", null, student)).body.total, 1);

      const [mine, theirs] = await Promise.all([tab(b, student), tab(a, recruiter)]);
      const told = heard(theirs, "pipeline");
      await call(b, "POST", `/jobs/${job._id}/apply`, {}, student);
      await told;
      const moved = heard(mine, "applications");
      const { candidates } = (await call(a, "GET", "/recruiter/candidates", null, recruiter)).body;
      await call(a, "PATCH", `/recruiter/pipeline/${candidates[0].id}`, { status: "shortlisted" }, recruiter);
      await moved;
      mine.close();
      theirs.close();
    });
    test("signing out on one copy closes that session's tabs on the other", async () => {
      const laptop = await register(a, "Tara");
      const phone = (await call(a, "POST", "/auth/login", { email: `tara${real ? 1 : 0}@test.dev`, password: "Passw0rd!" })).cookie;
      const [mine, other] = await Promise.all([tab(b, laptop), tab(b, phone)]);
      const gone = heard(mine, "disconnect");
      await call(a, "POST", "/auth/logout", {}, laptop);
      await gone;
      assert.ok(other.connected);
      other.close();
    });
    if (!real)
      test("when Redis goes away, each copy carries on by itself", async () => {
        const student = await register(a, "Uma", { openToRecruiters: true });
        const mine = await tab(a, student);
        await fake.stop();
        for (let i = 0; (await call(a, "GET", "/health")).body.cache === "redis"; i++) {
          assert.ok(i < 50, "still thinks Redis is there");
          await wait(50);
        }
        assert.equal((await call(a, "GET", "/jobs", null, student)).status, 200);
        const gone = heard(mine, "disconnect");
        await call(a, "POST", "/auth/logout", {}, student);
        await gone;
        assert.equal((await call(a, "GET", "/health")).status, 200);
      });
  });
after(closeCache);
