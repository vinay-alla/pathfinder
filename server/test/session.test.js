// Cookie sessions, CSRF, and sign-up that doesn't reveal who has an account.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { PASSWORD, apiUrl, get, post, sessionFrom, sessionHeaders, signUp, startApi } from "./harness.js";

const { default: User } = await import("../src/models/User.js");
const { setTransport } = await import("../src/services/mailer.js");
startApi();

const send = (method, path, { headers, body } = {}) => fetch(apiUrl() + path, { method, headers: { "Content-Type": "application/json", ...headers }, body: body && JSON.stringify(body) });

describe("the session cookie", () => {
  test("is hidden from scripts, limited to the API, and never in a reply's body", async () => {
    const u = await signUp("Cookie User");
    const res = await send("POST", "/auth/login", { body: { email: u.email, password: PASSWORD } });
    const [session, csrf] = res.headers.getSetCookie();
    assert.match(session, /^pf_session=.*Path=\/api;.*HttpOnly; SameSite=Lax$/);
    assert.match(csrf, /^pf_csrf=.*Path=\/;/);
    assert.doesNotMatch(csrf, /HttpOnly/);
    assert.doesNotMatch(session, /Secure/, "plain http on localhost");
    const text = await res.text();
    assert.ok(!text.includes(sessionFrom(res)));

    const https = await send("POST", "/auth/login", { headers: { "X-Forwarded-Proto": "https" }, body: { email: u.email, password: PASSWORD } });
    for (const c of https.headers.getSetCookie()) assert.match(c, /; Secure/);
  });
  test("an old-style bearer token no longer works", async () => {
    const u = await signUp("Bearer User");
    assert.equal((await send("GET", "/auth/me", { headers: { Authorization: `Bearer ${u.token}` } })).status, 401);
  });
  test("changes need the matching CSRF header; reading doesn't", async () => {
    const [a, b] = [await signUp("Csrf One"), await signUp("Csrf Two")];
    const cookie = { Cookie: `pf_session=${a.token}` };
    const change = (headers) => send("PUT", "/account/settings", { headers, body: { name: "New Name" } });
    assert.equal((await send("GET", "/auth/me", { headers: cookie })).status, 200);
    assert.equal((await change(cookie)).status, 403);
    assert.equal((await change({ ...cookie, "X-CSRF-Token": sessionHeaders(b.token)["X-CSRF-Token"] })).status, 403, "another session's token");
    assert.equal((await change({ Cookie: `pf_session=${a.token}; pf_csrf=planted`, "X-CSRF-Token": "planted" })).status, 403, "a planted pair");
    assert.equal((await change(sessionHeaders(a.token))).status, 200);
  });
  test("signing out and expired sessions clear both cookies", async () => {
    const u = await signUp("Leaving User");
    assert.equal((await send("POST", "/auth/logout", { headers: { Cookie: `pf_session=${u.token}` } })).status, 403, "not from another site");
    const gone = (res) => assert.equal(res.headers.getSetCookie().filter((c) => /^pf_(session|csrf)=;.*Expires=Thu, 01 Jan 1970/.test(c)).length, 2);
    const out = await send("POST", "/auth/logout", { headers: sessionHeaders(u.token) });
    assert.equal(out.status, 200);
    gone(out);
    gone(await send("GET", "/auth/me", { headers: { Cookie: "pf_session=nonsense" } }));
  });
});

describe("sign-up with email turned on", () => {
  const sent = [];
  before(() => {
    process.env.SMTP_URL = "smtp://localhost:1";
    setTransport({ sendMail: async (m) => sent.push(m) });
  });
  after(() => {
    delete process.env.SMTP_URL;
    setTransport(undefined);
  });
  const mailTo = (to) => sent.filter((m) => m.to === to).at(-1);
  const linkIn = (m) => new URL(/https?:\S+/.exec(m.text)[0]).searchParams.get("token");
  const register = (email, extra) => send("POST", "/auth/register", { body: { name: "New Person", email, password: PASSWORD, ...extra } });

  test("the answer is the same for a new and a taken address; only the inbox differs", async () => {
    await User.create({ name: "Taken", email: "taken@test.dev", role: "student", emailVerified: true });
    const [fresh, taken] = [await register("fresh@test.dev"), await register("taken@test.dev")];
    assert.deepEqual([fresh.status, await fresh.text()], [taken.status, await taken.text()]);
    assert.equal(fresh.status, 202);
    const names = (r) => r.headers.getSetCookie().map((c) => c.split("=")[0]);
    assert.deepEqual(names(fresh), names(taken));
    assert.match(mailTo("fresh@test.dev").subject, /Finish creating/);
    assert.match(mailTo("taken@test.dev").subject, /already have/);
    assert.equal(await User.exists({ email: "fresh@test.dev" }), null, "nothing is created until the link is opened");
  });
  test("opened in the same browser, the link creates the account with its password and role", async () => {
    const res = await register("mentor.new@test.dev", { role: "mentor" });
    const cookie = res.headers.getSetCookie().find((c) => c.startsWith("pf_signup=")).split(";")[0];
    const done = await send("POST", "/auth/email-link/verify", { headers: { Cookie: cookie }, body: { token: linkIn(mailTo("mentor.new@test.dev")) } });
    const { user } = await done.json();
    assert.deepEqual([user.role, user.emailVerified, user.hasPassword], ["mentor", true, true]);
    assert.ok(sessionFrom(done));
    assert.equal((await post("/auth/login", { email: "mentor.new@test.dev", password: PASSWORD })).status, 200);
  });
  test("a stranger who signs up with your address can't keep the password", async () => {
    await register("victim2@test.dev"); // the stranger's browser holds the cookie
    const r = await post("/auth/email-link/verify", { token: linkIn(mailTo("victim2@test.dev")) }); // you open the link
    assert.equal(r.body.user.hasPassword, false);
    assert.equal((await post("/auth/login", { email: "victim2@test.dev", password: PASSWORD })).status, 401);
  });
  test("sign-in links and resets don't reveal it either", async () => {
    for (const path of ["/auth/email-link", "/auth/forgot"]) {
      const [a, b] = [await post(path, { email: "taken@test.dev" }), await post(path, { email: "nobody@test.dev" })];
      assert.deepEqual([a.status, Object.keys(a.body), a.body.message], [b.status, Object.keys(b.body), b.body.message]);
    }
    assert.match(mailTo("nobody@test.dev").text, /don't have an account yet/);
    assert.equal((await get("/auth/me")).status, 401);
  });
});

describe("mail connection", () => {
  test("the password never travels unencrypted, except to this computer", async () => {
    const { smtpOptions } = await import("../src/services/mailer.js");
    assert.equal(smtpOptions("smtp://user:pass@smtp-relay.brevo.com:2525").requireTLS, true);
    assert.equal(smtpOptions("smtp://localhost:1025").requireTLS, false);
  });
});
