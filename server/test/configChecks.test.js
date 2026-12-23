// scripts/verify-live-config.js and the checks behind it: right answers, and never a value.
import { after, afterEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import * as C from "../src/services/configChecks.js";
import { verify } from "../../scripts/verify-live-config.js";
import { fakeGitHub } from "./fixtures/fakeGitHub.js";
import { apiUrl, startApi } from "./harness.js";

startApi();
Object.assign(C.SENTRY, { forMs: 30, everyMs: 10 });
const TOKEN = "cron-token-that-is-long-enough-1234";
const env = {
  SMTP_URL: "smtp://SECRETuser:SECRETpass@mail.test:2525", MAIL_FROM: "Pathfinder <SECRET@site.test>",
  GOOGLE_CLIENT_ID: "SECRETid.apps.googleusercontent.com", GITHUB_CLIENT_ID: "SECRETgh", GITHUB_CLIENT_SECRET: "SECRETghs",
  SENTRY_DSN: "https://abc123@o1.ingest.sentry.io/42", VITE_SENTRY_DSN: "https://abc124@o1.ingest.sentry.io/43", INTERNAL_CRON_TOKEN: TOKEN,
};
const real = globalThis.fetch;
/** Answers for the outside world; this computer is reached as usual */
const outside = (answers) => {
  globalThis.fetch = async (url, options) => {
    const { hostname } = new URL(url);
    if (hostname === "127.0.0.1") return real(url, options);
    const a = answers[Object.keys(answers).find((h) => hostname.endsWith(h))];
    if (!a) throw new TypeError(`fetch failed for ${url} SECRET`);
    return typeof a === "number" ? new Response("SECRET", { status: a }) : Response.json(a);
  };
};
const GOOD = { "googleapis.com": { error: "invalid_request", error_description: "client_secret is missing." }, "github.com": { error: "bad_verification_code" }, "sentry.io": 200 };
afterEach(() => {
  globalThis.fetch = real;
  for (const k of Object.keys(env)) delete process.env[k];
});

describe("each service", () => {
  test("nothing configured is \"not set\", not a failure", async () => {
    outside({});
    for (const r of Object.values(await C.serverChecks({}))) assert.equal(r.status, "not set");
  });
  test("email: right, wrong password, unreachable, blocked port, no sender", async () => {
    const mail = (e, connect) => C.checkEmail({ ...env, ...e }, connect);
    const throws = (code) => async () => {
      throw Object.assign(new Error("535 SECRETuser refused"), { code });
    };
    assert.equal((await mail({}, async () => true)).status, "pass");
    assert.match((await mail({}, throws("EAUTH"))).hint, /user name or password/);
    assert.match((await mail({}, throws("ETIMEDOUT"))).hint, /couldn't be reached/);
    assert.match((await mail({ RENDER: "true", SMTP_URL: "smtp://u:p@mail.test:587" }, async () => true)).hint, /blocks this port/);
    assert.match((await mail({ MAIL_FROM: "" }, async () => true)).hint, /MAIL_FROM/);
    assert.match((await mail({ SMTP_URL: "mail.test" }, async () => true)).hint, /must look like/);
  });
  test("Google and GitHub: known, unknown, half set", async () => {
    outside(GOOD);
    assert.equal((await C.checkGoogle(env)).status, "pass");
    assert.equal((await C.checkGitHub(env)).status, "pass");
    assert.match((await C.checkGitHub({ GITHUB_CLIENT_ID: "x" })).hint, /GITHUB_CLIENT_SECRET is missing/);
    assert.equal((await C.checkGoogle({ GOOGLE_CLIENT_ID: "nonsense" })).status, "fail");
    outside({ "googleapis.com": { error: "invalid_client", error_description: "The OAuth client was not found." }, "github.com": { error: "incorrect_client_credentials" } });
    assert.equal((await C.checkGoogle(env)).status, "fail");
    assert.equal((await C.checkGitHub(env)).status, "fail");
  });
  test("Sentry: accepted, refused, not a DSN", async () => {
    outside(GOOD);
    assert.equal((await C.checkSentry(env)).status, "pass");
    outside({ "sentry.io": 403 });
    assert.equal((await C.checkSentry(env)).status, "fail");
    let n = 0; // it accepts a wrong key until it has looked it up
    globalThis.fetch = async () => new Response("{}", { status: n++ ? 403 : 200 });
    assert.equal((await C.checkSentry(env)).status, "fail");
    assert.equal((await C.checkBrowserSentry({ VITE_SENTRY_DSN: "https://sentry.io" })).status, "fail");
  });
});

describe("the script", () => {
  let gh;
  after(() => gh?.close());
  const run = (e, options) => verify({ SITE_URL: apiUrl().replace("/api", ""), ...e }, { pause: 1, ...options });

  test("with the token, the server reports on itself", async () => {
    outside(GOOD);
    Object.assign(process.env, { INTERNAL_CRON_TOKEN: TOKEN, GITHUB_CLIENT_ID: "SECRETgh", GITHUB_CLIENT_SECRET: "SECRETghs" });
    const r = await run({ INTERNAL_CRON_TOKEN: TOKEN });
    assert.deepEqual([r.Site.status, r["GitHub sign-in"].status, r["Cron token"].status, r.Email.status, r["Backup secrets"].status], ["pass", "pass", "pass", "not set", "not set"]);
  });
  test("a wrong token, no token, and a server without one", async () => {
    assert.equal((await run({}))["Cron token"].status, "not set");
    process.env.INTERNAL_CRON_TOKEN = TOKEN;
    assert.equal((await run({ INTERNAL_CRON_TOKEN: "x".repeat(30) }))["Cron token"].status, "fail");
    assert.equal((await run({}))["Cron token"].status, "not checked");
  });
  test("the token is never sent without encryption", async () => {
    let sent = false;
    globalThis.fetch = async () => ((sent = true), Response.json({ ok: true }));
    assert.equal((await verify({ SITE_URL: "http://site.test", INTERNAL_CRON_TOKEN: TOKEN }, { pause: 1 })).Site.status, "fail");
    assert.equal(sent, false);
  });
  test("backups: complete, half set, public repository, wrong token", async () => {
    const backup = { MONGODB_URI: "mongodb+srv://SECRETu:SECRETp@db.test/x", BACKUP_PASSPHRASE: "SECRET".repeat(4), BACKUP_REPO: "me/vault", BACKUP_REPO_TOKEN: "test-token" };
    gh = await fakeGitHub();
    const check = async (e = {}) => {
      const r = await run({ ...backup, ...e }, { githubApi: gh.api });
      return [r["Backup secrets"], r["Backup storage"]];
    };
    assert.deepEqual((await check()).map((r) => r.status), ["pass", "pass"]);
    assert.match((await check({ BACKUP_PASSPHRASE: "" }))[0].hint, /Missing: BACKUP_PASSPHRASE\./);
    assert.match((await check({ BACKUP_PASSPHRASE: "short" }))[0].hint, /20 characters/);
    assert.equal((await check({ BACKUP_REPO_TOKEN: "wrong" }))[1].status, "fail");
    gh.state.isPrivate = false;
    assert.match((await check())[1].hint, /PUBLIC/);
  });
  test("no result ever contains a value", async () => {
    const all = [];
    for (const answers of [GOOD, {}, { "googleapis.com": 500, "github.com": 500, "sentry.io": 500 }]) {
      outside(answers);
      all.push(await C.serverChecks(env));
      all.push(await run({ BACKUP_REPO: "SECRET/SECRET", BACKUP_REPO_TOKEN: "SECRET", MONGODB_URI: "SECRET", BACKUP_PASSPHRASE: "SECRET", INTERNAL_CRON_TOKEN: "SECRET" }));
    }
    const text = JSON.stringify(all);
    for (const secret of ["SECRET", TOKEN, "abc123", "mail.test"]) assert.ok(!text.includes(secret), secret);
  });
});
