// End-to-end API tests against a throwaway in-memory MongoDB.
//   npm test   (from server/)
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";

delete process.env.GEMINI_API_KEY; // always exercise the built-in sample AI
delete process.env.ANTHROPIC_API_KEY;
process.env.LLM_PROVIDER = "none";
delete process.env.MONGODB_URI;
process.env.JWT_SECRET = "test-secret-that-is-long-enough-for-production-checks";
process.env.RECRUITER_SIGNUP_CODE = "test-code";

const { connectDB, disconnectDB } = await import("../src/db.js");
const { createApp } = await import("../src/app.js");
const { csrfFor } = await import("../src/services/session.js");

let server, base;
const call = async (method, path, { token, body, raw } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Cookie: `pf_session=${token}`, "X-CSRF-Token": csrfFor(token) } : {}) },
    body: raw ?? (body ? JSON.stringify(body) : undefined),
  });
  const reply = await res.json().catch(() => null);
  const session = /pf_session=([^;]+)/.exec(res.headers.getSetCookie().join("\n"))?.[1];
  return { status: res.status, body: session ? { ...reply, token: session } : reply };
};
const get = (p, o) => call("GET", p, o);
const post = (p, body, token) => call("POST", p, { body, token });
const put = (p, body, token) => call("PUT", p, { body, token });
const patch = (p, body, token) => call("PATCH", p, { body, token });
const del = (p, body, token) => call("DELETE", p, { body, token });

before(async () => {
  await connectDB({ ephemeral: true });
  server = createApp({ rateLimits: false }).listen(0);
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  server?.close();
  await disconnectDB();
});

const student = { name: "Asha Rao", email: "asha@test.dev", password: "Passw0rd!", openToRecruiters: true, profile: { targetRole: "Full Stack Developer", level: "intermediate", onboarded: true } };
let S; // student token
let R; // recruiter token
let studentId;

describe("health & basics", () => {
  test("health reports db connected", async () => {
    const r = await get("/health");
    assert.equal(r.status, 200);
    assert.equal(r.body.db, "connected");
  });
  test("unknown API route is a JSON 404", async () => {
    const r = await get("/nope");
    assert.equal(r.status, 404);
    assert.equal(r.body.error, "Not found");
  });
  test("malformed JSON is a 400, not a crash", async () => {
    const r = await call("POST", "/auth/login", { raw: "{bad json" });
    assert.equal(r.status, 400);
  });
});

describe("auth & roles", () => {
  test("rejects weak passwords and bad emails", async () => {
    assert.equal((await post("/auth/register", { ...student, password: "short" })).status, 400);
    assert.equal((await post("/auth/register", { ...student, password: "lettersonly" })).status, 400);
    assert.equal((await post("/auth/register", { ...student, email: "not-an-email" })).status, 400);
  });
  test("non-string credentials don't crash login", async () => {
    const r = await post("/auth/login", { email: { $ne: null }, password: { $ne: null } });
    assert.equal(r.status, 400);
  });
  test("student can register and sign in", async () => {
    const r = await post("/auth/register", student);
    assert.equal(r.status, 201);
    assert.equal(r.body.user.role, "student");
    assert.equal(r.body.user.passwordHash, undefined);
    assert.equal(r.body.user.tokenVersion, undefined);
    const l = await post("/auth/login", { email: "ASHA@test.dev", password: student.password });
    assert.equal(l.status, 200);
    S = l.body.token;
    studentId = l.body.user._id;
  });
  test("duplicate email is rejected", async () => {
    assert.equal((await post("/auth/register", student)).status, 409);
  });
  test("wrong password and wrong role are rejected", async () => {
    assert.equal((await post("/auth/login", { email: student.email, password: "Wrong1234" })).status, 401);
    assert.equal((await post("/auth/login", { email: student.email, password: student.password, role: "recruiter" })).status, 403);
  });
  test("admin can't self-register", async () => {
    const r = await post("/auth/register", { name: "Eve", email: "eve@test.dev", password: "Passw0rd!", role: "admin" });
    assert.equal(r.status, 400);
  });
  test("recruiter sign-up needs the access code", async () => {
    const base = { name: "Rita", email: "rita@test.dev", password: "Passw0rd!", role: "recruiter" };
    assert.equal((await post("/auth/register", base)).status, 403);
    assert.equal((await post("/auth/register", { ...base, signupCode: "wrong" })).status, 403);
    const ok = await post("/auth/register", { ...base, signupCode: "test-code" });
    assert.equal(ok.status, 201);
    R = ok.body.token;
  });
  test("protected routes need a valid token", async () => {
    assert.equal((await get("/dashboard")).status, 401);
    assert.equal((await get("/dashboard", { token: "garbage" })).status, 401);
    assert.equal((await get("/auth/me", { token: S })).status, 200);
  });
  test("students can't use recruiter routes", async () => {
    assert.equal((await get("/recruiter/candidates", { token: S })).status, 403);
  });
});

describe("student modules", () => {
  test("skill gap", async () => {
    const r = await post("/ai/skill-gap", { role: "Full Stack Developer", company: "Google" }, S);
    assert.equal(r.status, 200);
    assert.ok(r.body.readiness >= 0 && Array.isArray(r.body.missingSkills));
  });
  test("roadmap generation, topic toggle, and lessons stripped from responses", async () => {
    const r = await post("/ai/roadmap", { hours: 3 }, S);
    assert.equal(r.status, 200);
    assert.equal(r.body.roadmap.stages.length, 5);
    const t = await patch("/ai/roadmap/topic", { stage: 0, topic: 0, done: true }, S);
    assert.equal(t.body.roadmap.stages[0].topics[0].done, true);
  });
  test("learn module mirrors roadmap and serves lessons", async () => {
    const l = await get("/learn", { token: S });
    assert.equal(l.body.modules.length, 5);
    assert.equal(l.body.stats.lessonsDone, 1);
    const lesson = await get("/learn/0/1", { token: S });
    assert.equal(lesson.status, 200);
    assert.ok(lesson.body.lesson.sections.length > 0);
    assert.equal((await post("/learn/0/1/complete", {}, S)).body.done, true);
    const me = await get("/auth/me", { token: S });
    assert.equal(me.body.user.roadmap.stages[0].topics[1].done, true);
    assert.ok(!("lesson" in me.body.user.roadmap.stages[0].topics[1]));
    assert.equal((await get("/learn/9/9", { token: S })).status, 404);
  });
  test("regenerating the roadmap keeps progress", async () => {
    const r = await post("/ai/roadmap", {}, S);
    assert.equal(r.body.roadmap.stages[0].topics[0].done, true);
  });
  test("practice lab: coding, evaluation, MCQ", async () => {
    const c = await post("/ai/practice/coding", { topic: "Arrays", count: 2 }, S);
    assert.equal(c.body.problems.length, 2);
    const e = await post("/ai/practice/evaluate", { problem: c.body.problems[0], code: "function twoSum(nums, target) { const m = new Map(); /* ... */ }" }, S);
    assert.ok(typeof e.body.score === "number");
    const m = await post("/ai/practice/mcq", { count: 3 }, S);
    assert.ok(m.body.questions.length >= 1);
    assert.equal(m.body.questions[0].answerIndex, undefined);
    const done = await post("/ai/practice/mcq/submit", { id: m.body.id, answers: m.body.questions.map(() => 1) }, S);
    assert.equal(done.body.results.length, m.body.questions.length);
  });
  test("mock interview", async () => {
    const q = await post("/ai/interview/questions", { mode: "HR", count: 2 }, S);
    assert.ok(q.body.questions.length >= 1);
    const ev = await post("/ai/interview/evaluate", { id: q.body.id, index: 0, answer: "I led a team project where we shipped a campus app used by 300 students." }, S);
    assert.ok(ev.body.score >= 0);
    assert.equal((await post("/ai/interview/evaluate", { id: q.body.id, index: 1, answer: "   " }, S)).status, 400);
  });
  test("ATS resume: save, score, rewrite", async () => {
    const resume = {
      personal: { name: "Asha Rao", email: "asha@test.dev", phone: "+91 90000 00000", github: "github.com/asha", summary: "Final-year student building full stack apps with React and Node.js, looking for a software role." },
      skills: ["JavaScript", "React", "Node.js", "MongoDB", "Git", "HTML"],
      experience: [],
      projects: [{ name: "Campus App", tech: "React", bullets: ["Worked on login page", "Built a REST API serving 2,000 daily requests with Express"] }],
      education: [{ degree: "B.Tech CSE", school: "VIT" }],
      certifications: [],
    };
    assert.equal((await put("/resume", { resume }, S)).status, 200);
    const s = await post("/resume/score", { role: "Full Stack Developer" }, S);
    assert.ok(s.body.score > 0 && s.body.score <= 100);
    assert.ok(s.body.keywords.missing.includes("TypeScript"));
    const w = await post("/resume/rewrite", { bullet: "Worked on login page" }, S);
    assert.equal(w.body.rewrites.length, 3);
  });
  test("communication lab: speech, GD, vocabulary, progress", async () => {
    assert.equal((await post("/communication/speech/analyze", { transcript: "hi there" }, S)).status, 400);
    const sp = await post("/communication/speech/analyze", { topic: "Remote work", durationSec: 60, transcript: "Remote work gives engineers focus time and flexibility. However teams can feel disconnected, so a hybrid model with two office days balances collaboration and deep work." }, S);
    assert.ok(sp.body.overall >= 10 && sp.body.overall <= 95);
    const gd = await post("/communication/gd/start", {}, S);
    assert.ok(gd.body.messages.length >= 2);
    const msgs = [...gd.body.messages, { role: "user", name: "Asha", text: "I think the benefits are real, but only with good training." }];
    const turn = await post("/communication/gd/turn", { topic: gd.body.topic, messages: msgs }, S);
    assert.ok(turn.body.messages.length >= 1);
    const ev = await post("/communication/gd/evaluate", { topic: gd.body.topic, messages: [...msgs, ...turn.body.messages] }, S);
    assert.ok(ev.body.overall >= 0);
    const v = await get("/communication/vocab/daily", { token: S });
    assert.equal(v.body.words.length, 5);
    assert.equal((await post("/communication/vocab/quiz", { correct: 4, total: 5 }, S)).body.score, 80);
    const p = await get("/communication/progress", { token: S });
    assert.equal(p.body.speech.length, 1);
  });
  test("project library and Skill Vault", async () => {
    const recs = await post("/projects/recommend", { stack: "MERN Stack", language: "JavaScript", domain: "Finance & Fintech" }, S);
    assert.ok(recs.body.recommendations.length >= 2);
    const created = await post("/projects", { project: recs.body.recommendations[0] }, S);
    assert.equal(created.status, 201);
    const id = created.body.project._id;
    const n = created.body.project.milestones.length;
    assert.equal((await post(`/projects/${id}/complete`, {}, S)).status, 400);
    for (let i = 0; i < n; i++) await patch(`/projects/${id}/milestones/${i}`, { done: true }, S);
    assert.equal((await post(`/projects/${id}/complete`, {}, S)).status, 400); // no repo link yet
    assert.equal((await patch(`/projects/${id}`, { repoUrl: "not a url" }, S)).status, 400);
    await patch(`/projects/${id}`, { repoUrl: "https://github.com/asha/finance" }, S);
    assert.equal((await post(`/projects/${id}/complete`, {}, S)).body.project.status, "completed");
    const vault = await get("/projects/vault", { token: S });
    assert.ok(vault.body.skills.length > 0);
    assert.equal(vault.body.verifiedCount, 0); // the repository was never proven to be Asha's
    assert.equal((await post(`/projects/${id}/add-to-resume`, {}, S)).status, 200);
    assert.equal((await post(`/projects/${id}/add-to-resume`, {}, S)).status, 409);
    // Another user can't touch it
    assert.equal((await get(`/projects/${id}`, { token: R })).status, 404);
  });
  test("dashboard aggregates everything", async () => {
    const d = await get("/dashboard", { token: S });
    assert.equal(d.status, 200);
    for (const k of ["resumeScore", "communicationScore", "portfolioScore", "roadmapProgress"]) assert.ok(k in d.body.metrics, k);
    assert.ok(d.body.employability > 0);
  });
});

describe("recruiter portal & privacy", () => {
  let hiddenToken;
  test("only students who opted in are visible", async () => {
    const hidden = await post("/auth/register", { name: "Hidden Hari", email: "hari@test.dev", password: "Passw0rd!", openToRecruiters: false });
    hiddenToken = hidden.body.token;
    const r = await get("/recruiter/candidates", { token: R });
    const names = r.body.candidates.map((c) => c.name);
    assert.ok(names.includes("Asha Rao"));
    assert.ok(!names.includes("Hidden Hari"));
    assert.equal((await get(`/recruiter/candidates/${hidden.body.user._id}`, { token: R })).status, 404);
  });
  test("candidate profile includes verified skills but no secrets", async () => {
    const r = await get(`/recruiter/candidates/${studentId}`, { token: R });
    assert.equal(r.status, 200);
    assert.ok(r.body.candidate.vault.length > 0);
    assert.equal(r.body.candidate.passwordHash, undefined);
  });
  test("jobs, matching, pipeline and analytics", async () => {
    const job = await post("/recruiter/jobs", { title: "SDE-1", role: "Full Stack Developer", skills: "React, Node.js, MongoDB" }, R);
    assert.equal(job.status, 201);
    const ranked = await get(`/recruiter/candidates?jobId=${job.body.job._id}&sort=match`, { token: R });
    assert.ok(ranked.body.candidates[0].roleMatch > 0);
    assert.equal((await patch(`/recruiter/pipeline/${studentId}`, { status: "interview" }, R)).status, 400);
    const p = await patch(`/recruiter/pipeline/${studentId}`, { status: "interview", interviewAt: "2030-01-10T10:00:00Z", interviewMode: "Online" }, R);
    assert.equal(p.body.pipeline.status, "interview");
    const board = await get("/recruiter/pipeline", { token: R });
    assert.equal(board.body.board.interview.length, 1);
    const a = await get("/recruiter/analytics", { token: R });
    assert.equal(a.body.totals.talent, 1);
  });
  test("a student hiding their profile disappears from recruiters", async () => {
    await put("/account/settings", { openToRecruiters: false }, S);
    assert.equal((await get("/recruiter/candidates", { token: R })).body.candidates.length, 0);
    await put("/account/settings", { openToRecruiters: true }, S);
  });
  test("hidden student can delete their account", async () => {
    assert.equal((await del("/account", { password: "wrong" }, hiddenToken)).status, 400);
    assert.equal((await del("/account", { password: "Passw0rd!" }, hiddenToken)).status, 200);
    assert.equal((await get("/auth/me", { token: hiddenToken })).status, 401);
  });
});

describe("account settings", () => {
  test("password change signs out old sessions", async () => {
    const old = S;
    assert.equal((await post("/account/password", { currentPassword: "nope", newPassword: "N3wPassword" }, S)).status, 400);
    const r = await post("/account/password", { currentPassword: student.password, newPassword: "N3wPassword" }, S);
    assert.equal(r.status, 200);
    assert.equal((await get("/auth/me", { token: old })).status, 401);
    assert.equal((await get("/auth/me", { token: r.body.token })).status, 200);
    assert.equal((await post("/auth/login", { email: student.email, password: "N3wPassword" })).status, 200);
    S = r.body.token;
  });
  test("data export contains the account and projects", async () => {
    const r = await get("/account/export", { token: S });
    assert.equal(r.body.account.email, student.email);
    assert.equal(r.body.projects.length, 1);
    assert.equal(r.body.account.passwordHash, undefined);
  });
});

describe("rate limiting", () => {
  test("repeated sign-in attempts are throttled", async () => {
    const limited = createApp({ rateLimits: true }).listen(0);
    const url = `http://127.0.0.1:${limited.address().port}/api/auth/login`;
    let last;
    for (let i = 0; i < 31; i++) {
      last = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "x@test.dev", password: "Wrong1234" }) });
    }
    limited.close();
    assert.equal(last.status, 429);
    assert.match((await last.json()).error, /Too many attempts/);
  });
});

describe("notifications to students", () => {
  test("recruiter actions reach the student, private notes never do", async () => {
    const before = await get("/account/notifications", { token: S });
    assert.ok(before.body.items.some((i) => i.status === "interview")); // scheduled earlier in this run
    assert.ok(before.body.unread >= 1);
    await post("/account/notifications/seen", {}, S);
    assert.equal((await get("/account/notifications", { token: S })).body.unread, 0);

    await patch(`/recruiter/pipeline/${studentId}`, { notes: "secret note" }, R);
    const afterNotes = await get("/account/notifications", { token: S });
    assert.equal(afterNotes.body.unread, 0, "editing private notes must not notify");
    assert.ok(!JSON.stringify(afterNotes.body).includes("secret note"));

    await patch(`/recruiter/pipeline/${studentId}`, { status: "hired" }, R);
    const hired = await get("/account/notifications", { token: S });
    assert.equal(hired.body.unread, 1);
    assert.equal(hired.body.items[0].status, "hired");
  });
  test("recruiters get an empty list", async () => {
    assert.deepEqual((await get("/account/notifications", { token: R })).body, { items: [], unread: 0 });
  });
});

describe("password reset", () => {
  test("same reply for unknown emails; single-use token; signs out old sessions", async () => {
    const unknown = await post("/auth/forgot", { email: "ghost@test.dev" });
    assert.equal(unknown.status, 200);
    assert.equal(unknown.body.devResetUrl, undefined);

    const r = await post("/auth/forgot", { email: student.email });
    const token = new URL(r.body.devResetUrl).searchParams.get("token");
    assert.equal(r.body.message, unknown.body.message);

    assert.equal((await post("/auth/reset", { token, password: "short" })).status, 400);
    const ok = await post("/auth/reset", { token, password: "R3setPassword" });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.user.resetTokenHash, undefined);
    assert.equal((await post("/auth/reset", { token, password: "An0therPass" })).status, 400, "token is single-use");
    assert.equal((await get("/auth/me", { token: S })).status, 401, "old sessions are signed out");
    S = ok.body.token;
  });
});

describe("admin console", () => {
  let A;
  before(async () => {
    const { default: User } = await import("../src/models/User.js");
    const bcrypt = (await import("bcryptjs")).default;
    await User.create({ name: "Ada Admin", email: "ada@test.dev", role: "admin", passwordHash: await bcrypt.hash("Adm1nPass", 4) });
    A = (await post("/auth/login", { email: "ada@test.dev", password: "Adm1nPass" })).body.token;
  });
  test("only admins can use it", async () => {
    assert.equal((await get("/admin/stats", { token: R })).status, 403);
    const s = await get("/admin/stats", { token: A });
    assert.equal(s.status, 200);
    assert.equal(s.body.signups.length, 30);
    assert.ok(s.body.users.total >= 3);
  });
  test("search, suspend and restore", async () => {
    const found = await get("/admin/users?q=asha", { token: A });
    assert.equal(found.body.total, 1);
    const id = found.body.users[0].id;
    assert.equal((await patch(`/admin/users/${id}`, { disabled: true }, A)).status, 200);
    assert.equal((await get("/auth/me", { token: S })).status, 401, "suspension signs the user out");
    assert.equal((await post("/auth/login", { email: student.email, password: "R3setPassword" })).status, 403);
    await patch(`/admin/users/${id}`, { disabled: false }, A);
    S = (await post("/auth/login", { email: student.email, password: "R3setPassword" })).body.token;
    assert.ok(S);
  });
  test("guard rails: can't lock yourself out or remove the last admin", async () => {
    const me = (await get("/admin/users?q=ada", { token: A })).body.users[0].id;
    assert.equal((await patch(`/admin/users/${me}`, { role: "student" }, A)).status, 400);
    assert.equal((await patch(`/admin/users/${me}`, { disabled: true }, A)).status, 400);
    assert.equal((await del(`/admin/users/${me}`, null, A)).status, 400);
    assert.equal((await del("/account", { password: "Adm1nPass" }, A)).status, 400, "last admin can't self-delete");
  });
});

describe("college portal", () => {
  let A, C, C2, collegeId;
  before(async () => {
    A = (await post("/auth/login", { email: "ada@test.dev", password: "Adm1nPass" })).body.token;
    const c = await post("/auth/register", { name: "VIT Placement Cell", email: "tpo@vit.test", password: "Passw0rd!", role: "college" });
    C = c.body.token;
    collegeId = c.body.user._id;
    await put("/account/settings", { company: "VIT Vellore" }, C);
    C2 = (await post("/auth/register", { name: "Other Cell", email: "tpo@other.test", password: "Passw0rd!", role: "college" })).body.token;
  });
  test("unverified colleges see nothing and can't be linked to", async () => {
    const o = await get("/college/overview", { token: C });
    assert.equal(o.status, 403);
    assert.match(o.body.error, /verification/);
    const n = await get("/network", { token: S });
    assert.equal(n.status, 200);
    assert.ok(!n.body.colleges.some((c) => c.id === collegeId));
    assert.equal((await put("/network/college", { collegeId }, S)).status, 404);
  });
  test("only admins verify colleges, without signing them out; verified names are locked", async () => {
    assert.equal((await patch(`/admin/users/${collegeId}`, { verified: true }, R)).status, 403);
    assert.equal((await patch(`/admin/users/${studentId}`, { verified: true }, A)).status, 400);
    assert.equal((await patch(`/admin/users/${collegeId}`, { verified: true }, A)).status, 200);
    assert.equal((await get("/auth/me", { token: C })).body.user.verified, true);
    assert.equal((await put("/account/settings", { company: "IIT Bombay" }, C)).status, 400);
    const other = (await get("/admin/users?q=tpo@other", { token: A })).body.users[0].id;
    await patch(`/admin/users/${other}`, { verified: true }, A);
  });
  test("roles are kept apart", async () => {
    assert.equal((await get("/college/overview", { token: S })).status, 403);
    assert.equal((await get("/college/overview", { token: R })).status, 403);
    assert.equal((await get("/recruiter/candidates", { token: C })).status, 403);
    assert.equal((await get("/network", { token: C })).status, 403);
  });
  test("student confirms their college (suggested from the resume)", async () => {
    const n = await get("/network", { token: S });
    assert.equal(n.body.suggestedCollegeId, collegeId, "resume school VIT suggests VIT Vellore");
    assert.equal((await get("/college/overview", { token: C })).body.totals.students, 0, "a suggestion alone shares nothing");
    assert.equal((await put("/network/college", { collegeId: "nope" }, S)).status, 404);
    assert.equal((await put("/network/college", { collegeId }, S)).status, 200);
    assert.equal((await get("/network", { token: S })).body.college.name, "VIT Vellore");
  });
  test("cohort dashboard: averages, readiness bands, modules, placements", async () => {
    const o = await get("/college/overview", { token: C });
    assert.equal(o.status, 200);
    assert.equal(o.body.totals.students, 1);
    assert.equal(o.body.readinessBands.reduce((s, b) => s + b.count, 0), 1);
    assert.equal(o.body.modules.length, 8);
    assert.ok(o.body.averages.ats > 0);
    assert.equal(o.body.placements.students.hired, 1, "hired earlier by the recruiter");
    assert.equal(o.body.placements.placementRate, 100);
    assert.ok(o.body.placements.entries.some((e) => e.status === "hired" && e.count === 1));
    const list = await get("/college/students?filter=hired", { token: C });
    assert.equal(list.body.students.length, 1);
    assert.ok(Array.isArray(list.body.students[0].risks));
  });
  test("student detail never includes recruiter notes", async () => {
    const d = await get(`/college/students/${studentId}`, { token: C });
    assert.equal(d.status, 200);
    assert.equal(d.body.student.placements[0].status, "hired");
    assert.ok(!JSON.stringify(d.body).includes("secret note"));
    assert.equal(d.body.student.passwordHash, undefined);
    assert.equal(d.body.student.resume, undefined);
  });
  test("other colleges can't see the student; unlinking hides them", async () => {
    assert.equal((await get(`/college/students/${studentId}`, { token: C2 })).status, 404);
    assert.equal((await get("/college/overview", { token: C2 })).body.totals.students, 0);
    await put("/network/college", { collegeId: null }, S);
    assert.equal((await get(`/college/students/${studentId}`, { token: C })).status, 404);
    await put("/network/college", { collegeId }, S);
  });
  test("placement cell can remove a wrongly linked student; deleting the college unlinks everyone", async () => {
    assert.equal((await del(`/college/students/${studentId}`, null, C)).status, 200);
    assert.equal((await get("/network", { token: S })).body.college, null);
    await put("/network/college", { collegeId }, S);
    assert.equal((await del("/account", { password: "Passw0rd!" }, C)).status, 200);
    assert.equal((await get("/network", { token: S })).body.college, null);
  });
});

describe("mentor portal", () => {
  let M, M2, mentorshipId, goalId, projectId;
  before(async () => {
    M = (await post("/auth/register", { name: "Maya Mentor", email: "maya@mentor.test", password: "Passw0rd!", role: "mentor" })).body.token;
    M2 = (await post("/auth/register", { name: "Other Mentor", email: "other@mentor.test", password: "Passw0rd!", role: "mentor" })).body.token;
  });
  test("student invites a mentor by email", async () => {
    assert.equal((await post("/network/mentors", { email: "bad" }, S)).status, 400);
    assert.equal((await post("/network/mentors", { email: "rita@test.dev" }, S)).status, 404, "recruiters aren't mentors");
    const r = await post("/network/mentors", { email: "MAYA@mentor.test" }, S);
    assert.equal(r.status, 201);
    mentorshipId = r.body.id;
    assert.equal((await post("/network/mentors", { email: "maya@mentor.test" }, S)).status, 409);
    assert.equal((await get("/mentor/mentees", { token: S })).status, 403);
  });
  test("pending invitations grant no access until accepted", async () => {
    assert.equal((await get(`/mentor/mentees/${studentId}`, { token: M })).status, 404);
    const list = await get("/mentor/mentees", { token: M });
    assert.equal(list.body.mentees.length, 0);
    assert.equal(list.body.invitations.length, 1);
    const inv = list.body.invitations[0].id;
    assert.equal((await post(`/mentor/invitations/${inv}`, { accept: true }, M2)).status, 404);
    assert.equal((await post(`/mentor/invitations/${inv}`, { accept: true }, M)).status, 200);
    assert.equal((await get("/mentor/mentees", { token: M })).body.mentees.length, 1);
  });
  test("mentor sees progress, resume, projects and speech, never recruiter notes", async () => {
    const d = await get(`/mentor/mentees/${studentId}`, { token: M });
    assert.equal(d.status, 200);
    assert.ok(d.body.mentee.resume);
    assert.equal(d.body.mentee.projects.length, 1);
    assert.ok(d.body.mentee.speech.some((s) => s.kind === "speech"));
    assert.ok(d.body.mentee.roadmap.length > 0);
    assert.ok(!JSON.stringify(d.body).includes("secret note"));
    projectId = d.body.mentee.projects[0].id;
    assert.equal((await get(`/mentor/mentees/${studentId}`, { token: M2 })).status, 404);
  });
  test("feedback and goals", async () => {
    assert.equal((await post(`/mentor/mentees/${studentId}/feedback`, { body: "  " }, M)).status, 400);
    const f = await post(`/mentor/mentees/${studentId}/feedback`, { target: "project", refId: projectId, refTitle: "Finance app", body: "Add tests for the API." }, M);
    assert.equal(f.status, 201);
    assert.equal((await post(`/mentor/mentees/${studentId}/feedback`, { target: "resume", body: "Quantify your impact." }, M)).status, 201);
    assert.equal((await post(`/mentor/mentees/${studentId}/feedback`, { body: "Sneaky" }, M2)).status, 404);
    assert.equal((await post(`/mentor/mentees/${studentId}/goals`, { title: "" }, M)).status, 400);
    assert.equal((await post(`/mentor/mentees/${studentId}/goals`, { title: "Mock interview", dueAt: "not a date" }, M)).status, 400);
    const g = await post(`/mentor/mentees/${studentId}/goals`, { title: "Two mock interviews", detail: "Focus on system design", dueAt: "2030-02-01" }, M);
    assert.equal(g.status, 201);
    goalId = g.body.goal._id;
    assert.equal((await patch(`/mentor/goals/${goalId}`, { title: "Hijack" }, M2)).status, 404);
  });
  test("student sees feedback and goals, is notified, and ticks goals off", async () => {
    const n = await get("/network", { token: S });
    assert.equal(n.body.feedback.length, 2);
    assert.equal(n.body.feedback.find((f) => f.target === "project").mentor, "Maya Mentor");
    assert.equal(n.body.goals[0].title, "Two mock interviews");
    assert.equal(n.body.mentors[0].status, "active");
    const notes = await get("/account/notifications", { token: S });
    assert.ok(notes.body.items.some((i) => i.status === "feedback" && i.unread));
    assert.ok(notes.body.items.some((i) => i.status === "goal"));
    assert.equal((await patch(`/network/goals/${goalId}`, { done: true }, S)).status, 200);
    assert.equal((await get("/mentor/mentees", { token: M })).body.mentees[0].goals.done, 1);
  });
  test("admin can assign a mentor directly", async () => {
    const A = (await post("/auth/login", { email: "ada@test.dev", password: "Adm1nPass" })).body.token;
    assert.equal((await post("/admin/mentorships", { studentId, mentorEmail: "rita@test.dev" }, A)).status, 404);
    assert.equal((await post("/admin/mentorships", { studentId, mentorEmail: "other@mentor.test" }, R)).status, 403);
    assert.equal((await post("/admin/mentorships", { studentId, mentorEmail: "other@mentor.test" }, A)).status, 201);
    assert.equal((await get(`/mentor/mentees/${studentId}`, { token: M2 })).status, 200);
  });
  test("ending a mentorship revokes access but the student keeps the feedback", async () => {
    assert.equal((await del(`/network/mentors/${mentorshipId}`, null, S)).status, 200);
    assert.equal((await get(`/mentor/mentees/${studentId}`, { token: M })).status, 404);
    assert.equal((await post(`/mentor/mentees/${studentId}/goals`, { title: "Late goal" }, M)).status, 404);
    assert.equal((await get("/network", { token: S })).body.feedback.length, 2);
  });
});

describe("sign-in providers", () => {
  test("only email links are on without provider keys", async () => {
    const r = await get("/auth/providers");
    assert.deepEqual(r.body, { google: null, apple: null, github: false, email: true });
    assert.equal((await post("/auth/google", { credential: "x" })).status, 503);
    assert.equal((await post("/auth/apple", { idToken: "x" })).status, 503);
  });
  test("security headers let the Google and Apple popups report back", async () => {
    const r = await fetch(`${base}/health`);
    assert.equal(r.headers.get("cross-origin-opener-policy"), "same-origin-allow-popups");
    assert.equal(r.headers.get("referrer-policy"), "strict-origin-when-cross-origin");
  });
  test("production only offers options that can finish", async () => {
    const keys = ["NODE_ENV", "APP_URL", "SMTP_URL", "GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"];
    const saved = keys.map((k) => [k, process.env[k]]);
    const offered = async () => {
      const { github, email } = (await get("/auth/providers")).body;
      return { github, email };
    };
    try {
      for (const k of keys) delete process.env[k];
      Object.assign(process.env, { NODE_ENV: "production", GITHUB_CLIENT_ID: "id", GITHUB_CLIENT_SECRET: "secret" });
      assert.deepEqual(await offered(), { github: false, email: false }, "no APP_URL to come back to");
      process.env.APP_URL = "https://pathfinder.test";
      assert.deepEqual(await offered(), { github: true, email: false }, "no mail server to send links");
      process.env.SMTP_URL = "smtp://localhost:2525";
      assert.deepEqual(await offered(), { github: true, email: true });
    } finally {
      for (const [k, v] of saved) v === undefined ? delete process.env[k] : (process.env[k] = v);
    }
  });
  test("email link creates a passwordless student once, then is spent", async () => {
    assert.equal((await post("/auth/email-link", { email: "bad" })).status, 400);
    const sent = await post("/auth/email-link", { email: "Link@Test.dev", name: "Link User", profile: { targetRole: "Data Analyst", onboarded: true } });
    assert.equal(sent.status, 200);
    const token = new URL(sent.body.devLoginUrl).searchParams.get("token");
    const ok = await post("/auth/email-link/verify", { token });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.isNew, true);
    assert.equal(ok.body.user.email, "link@test.dev");
    assert.equal(ok.body.user.targetRole, "Data Analyst");
    assert.equal(ok.body.user.hasPassword, false);
    assert.equal(ok.body.user.passwordHash, undefined);
    assert.equal((await post("/auth/email-link/verify", { token })).status, 400, "links are single-use");

    // Password sign-in explains how to get in; Settings can add a first password without a current one
    const pw = await post("/auth/login", { email: "link@test.dev", password: "Whatever1" });
    assert.equal(pw.status, 401);
    assert.equal(pw.body.error, (await post("/auth/login", { email: "ghost@test.dev", password: "Whatever1" })).body.error, "doesn't reveal the account");
    assert.equal((await post("/account/password", { newPassword: "N3wPassword" }, ok.body.token)).status, 200);
    assert.equal((await post("/auth/login", { email: "link@test.dev", password: "N3wPassword" })).status, 200);
  });
  test("existing users get a link without re-entering a name", async () => {
    const r = await post("/auth/email-link", { email: student.email });
    assert.equal(r.status, 200);
    const v = await post("/auth/email-link/verify", { token: new URL(r.body.devLoginUrl).searchParams.get("token") });
    assert.equal(v.body.isNew, false);
    assert.equal(v.body.user.email, student.email);
  });
});

describe("DSA sheet", () => {
  test("lists problems and tracks status, bookmarks and notes", async () => {
    const r = await get("/dsa", { token: S });
    assert.equal(r.status, 200);
    assert.ok(r.body.problems.length >= 120);
    assert.ok(r.body.problems.every((p) => p.url.startsWith("https://leetcode.com/problems/")));
    assert.equal((await patch("/dsa/two-sum", { status: "solved", notes: "hash map" }, S)).body.progress.status, "solved");
    assert.equal((await patch("/dsa/two-sum", { bookmarked: true }, S)).body.progress.notes, "hash map");
    assert.equal((await patch("/dsa/two-sum", { status: "done" }, S)).status, 400);
    assert.equal((await patch("/dsa/not-a-problem", { status: "solved" }, S)).status, 404);
    assert.equal((await get("/dsa", { token: S })).body.progress["two-sum"].bookmarked, true);
  });
});

describe("company readiness & ATS marks", () => {
  test("readiness is out of 100 with parts, gates and fixes", async () => {
    const list = await get("/resume/companies", { token: S });
    assert.ok(list.body.companies.includes("Google"));
    const r = await post("/resume/readiness", { company: "Google" }, S);
    assert.equal(r.status, 200);
    assert.ok(r.body.score >= 0 && r.body.score <= 100);
    assert.equal(r.body.parts.reduce((s, p) => s + p.weight, 0), 100);
    assert.equal(r.body.score, r.body.parts.reduce((s, p) => s + p.points, 0));
    assert.ok(["Ready to apply", "Almost there", "Not ready yet"].includes(r.body.verdict));
    assert.equal(r.body.dsaSolved, 1, "counts the solved DSA problem");
    const other = await post("/resume/readiness", { company: "Some Startup" }, S);
    assert.equal(other.body.company.name, "Some Startup");
  });
  test("ATS scan returns a grade and points that add up", async () => {
    const r = await post("/resume/score", { role: "Frontend Developer" }, S);
    assert.equal(r.status, 200);
    assert.ok(r.body.grade.letter);
    assert.equal(r.body.score, r.body.breakdown.reduce((s, b) => s + b.points, 0));
  });
});

describe("project catalog & GitHub", () => {
  test("catalog projects can be started", async () => {
    const c = await get("/projects/catalog", { token: S });
    assert.ok(c.body.projects.length >= 20);
    const r = await post("/projects", { project: c.body.projects[0] }, S);
    assert.equal(r.status, 201);
    assert.ok(r.body.project.milestones.length >= 3);
  });
  test("GitHub username is validated", async () => {
    assert.equal((await put("/projects/github", { username: "bad name!" }, S)).status, 400);
    assert.equal((await get("/projects/github/repos?user=-bad-", { token: S })).status, 400);
    assert.equal((await put("/projects/github", { username: "octocat" }, S)).body.user.githubUsername, "octocat");
  });
});

describe("embedded database", () => {
  test("refuses a port that something else is already using", async () => {
    const { createServer } = await import("node:net");
    const { assertPortFree } = await import("../src/db.js");
    const other = createServer().listen(0, "127.0.0.1");
    await new Promise((r) => other.once("listening", r));
    const { port } = other.address();
    await assert.rejects(assertPortFree(port, 0), /already in use/);
    await new Promise((r) => other.close(r));
    await assertPortFree(port, 0);
  });
});
