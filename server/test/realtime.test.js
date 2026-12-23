// Live updates: who gets told what, and who can't connect.
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { io as connect } from "socket.io-client";
import { apiUrl, get, patch, post, signUp, startApi, sessionHeaders } from "./harness.js";

const { default: User } = await import("../src/models/User.js");
const { realtimeStatus } = await import("../src/realtime.js");
startApi();

const open = [];
after(() => open.forEach((s) => s.close()));

/** Connects and records every event. `next(event)` waits for one that hasn't been read yet. */
async function live(token) {
  const s = connect(new URL(apiUrl()).origin, { path: "/api/socket", extraHeaders: sessionHeaders(token), transports: ["websocket"], reconnection: false, forceNew: true });
  open.push(s);
  const seen = [];
  s.onAny((e) => seen.push(e));
  await new Promise((resolve, reject) => {
    s.once("connect", resolve);
    s.once("connect_error", reject);
  });
  const next = async (event) => {
    for (let i = 0; i < 100; i++) {
      const at = seen.indexOf(event);
      if (at >= 0) return seen.splice(at, 1);
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error(`no "${event}" event; got ${seen}`);
  };
  return { s, seen, next };
}
const settle = () => new Promise((r) => setTimeout(r, 150));

describe("live updates", () => {
  test("only a valid, current session can connect", async () => {
    await assert.rejects(live(undefined), /unauthorized/);
    await assert.rejects(live("nonsense"), /unauthorized/);
    const u = await signUp("Revoked Rani");
    await User.updateOne({ _id: u.id }, { $inc: { tokenVersion: 1 } });
    await assert.rejects(live(u.token), /unauthorized/);
  });

  test("applying tells the recruiter; moving the candidate tells the student and the recruiter's other tabs", async () => {
    const recruiter = await signUp("Live Recruiter", { role: "recruiter" });
    const student = await signUp("Live Student", { openToRecruiters: true });
    const other = await signUp("Live Bystander", { openToRecruiters: true });
    await User.updateOne({ _id: student.id }, { resume: { personal: { name: "Live Student" }, skills: ["React"] } });
    const { job } = (await post("/recruiter/jobs", { title: "Dev", skills: ["React"] }, recruiter.token)).body;
    const [r1, r2, s, o] = await Promise.all([live(recruiter.token), live(recruiter.token), live(student.token), live(other.token)]);
    assert.ok(realtimeStatus().connections >= 4);

    assert.equal((await post(`/jobs/${job._id}/apply`, {}, student.token)).status, 201);
    await r1.next("notification");
    await r2.next("pipeline");
    await r1.next("pipeline");
    await s.next("applications");

    await patch(`/recruiter/pipeline/${student.id}`, { status: "shortlisted" }, recruiter.token);
    await s.next("notification");
    await s.next("applications");
    await r1.next("pipeline");
    await r2.next("pipeline");
    assert.equal((await get("/account/notifications", student.token)).body.items[0].status, "shortlisted");

    // Private notes: the recruiter's tabs update, the student hears nothing
    s.seen.length = 0;
    await patch(`/recruiter/pipeline/${student.id}`, { notes: "Strong on hooks" }, recruiter.token);
    await r2.next("pipeline");
    await settle();
    assert.deepEqual(s.seen, []);
    assert.deepEqual(o.seen, []);
  });

  test("changing the password cuts the live connection", async () => {
    const u = await signUp("Password Pia");
    const { s } = await live(u.token);
    const gone = new Promise((r) => s.once("disconnect", r));
    const res = await post("/account/password", { currentPassword: "Passw0rd!", newPassword: "N3wPassword" }, u.token);
    assert.equal(await gone, "io server disconnect");
    await live(res.body.token);
  });

  test("signing out closes that session's tabs, and no other device's", async () => {
    const u = await signUp("Two Device Tara");
    const phone = (await post("/auth/login", { email: u.email, password: "Passw0rd!" })).body.token;
    assert.notEqual(phone, u.token);
    const [tab1, tab2, other] = await Promise.all([live(u.token), live(u.token), live(phone)]);
    const gone = Promise.all([tab1, tab2].map(({ s }) => new Promise((r) => s.once("disconnect", r))));
    assert.equal((await post("/auth/logout", {}, u.token)).status, 200);
    assert.deepEqual(await gone, ["io server disconnect", "io server disconnect"]);
    await settle();
    assert.ok(other.s.connected);
  });

  test("a college hears when an admin verifies it", async () => {
    const admin = await signUp("Live Admin");
    await User.updateOne({ _id: admin.id }, { role: "admin" });
    const college = await signUp("Live College", { role: "college" });
    const c = await live(college.token);
    await patch(`/admin/users/${college.id}`, { verified: true }, admin.token);
    await c.next("account");
    const n = (await get("/account/notifications", college.token)).body;
    assert.equal(n.unread, 1);
    assert.equal(n.items[0].status, "verified");
  });
});
