// The promises that keep real students safe and their scores honest.
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { PASSWORD, apiUrl, del, get, patch, post, put, signUp, startApi } from "./harness.js";

const { default: User } = await import("../src/models/User.js");
const { default: Quiz } = await import("../src/models/Quiz.js");
const { default: Interview } = await import("../src/models/Interview.js");
const { default: Pipeline } = await import("../src/models/Pipeline.js");
const { DOMAIN, PASSWORD: DEMO_PASSWORD, seedDemo } = await import("../src/seed.js");
const { migrate } = await import("../src/services/migrate.js");

startApi();

const demo = async (who, role) => (await post("/auth/login", { email: `${who}@${DOMAIN}`, password: DEMO_PASSWORD, role })).body.token;
let real, recruiter;
before(async () => {
  await seedDemo({ admin: true, log: () => {} });
  real = await signUp("Real Riya", { openToRecruiters: true, profile: { targetRole: "Backend Developer", onboarded: true } });
  recruiter = await signUp("Real Recruiter", { role: "recruiter" });
});

describe("demo accounts live apart from real ones", () => {
  test("the public demo recruiter can't see, open or shortlist a real student", async () => {
    const t = await demo("recruiter", "recruiter");
    const { candidates } = (await get("/recruiter/candidates", t)).body;
    assert.ok(candidates.length >= 10);
    assert.ok(candidates.every((c) => c.email.endsWith(`@${DOMAIN}`)));
    assert.equal((await get(`/recruiter/candidates/${real.id}`, t)).status, 404);
    assert.equal((await patch(`/recruiter/pipeline/${real.id}`, { status: "shortlisted" }, t)).status, 404);
    const pipeline = (await get("/recruiter/pipeline", t)).body.board;
    assert.ok(!Object.values(pipeline).flat().some((c) => c.id === real.id));
  });
  test("real recruiters see real students only", async () => {
    const { candidates } = (await get("/recruiter/candidates", recruiter.token)).body;
    assert.deepEqual(candidates.map((c) => c.email), [real.email]);
  });
  test("real students can't share progress with a demo college or mentor", async () => {
    const net = (await get("/network", real.token)).body;
    assert.deepEqual(net.colleges, []);
    const college = await User.findOne({ email: `college@${DOMAIN}` });
    assert.equal((await put("/network/college", { collegeId: String(college._id) }, real.token)).status, 404);
    assert.equal((await post("/network/mentors", { email: `mentor@${DOMAIN}` }, real.token)).status, 404);
  });
  test("links made before the split stop working", async () => {
    const [college, r, mentor] = await Promise.all(["college", "recruiter", "mentor"].map((w) => User.findOne({ email: `${w}@${DOMAIN}` })));
    await User.updateOne({ _id: real.id }, { college: college._id });
    await Pipeline.create({ recruiter: r._id, candidate: real.id, status: "shortlisted" });
    const { default: Mentorship } = await import("../src/models/Mentorship.js");
    await Mentorship.create({ mentor: mentor._id, student: real.id, status: "active", invitedBy: "student" });
    assert.equal((await get(`/college/students/${real.id}`, await demo("college", "college"))).status, 404);
    const mt = await demo("mentor", "mentor");
    assert.equal((await get(`/mentor/mentees/${real.id}`, mt)).status, 404);
    assert.ok(!(await get("/mentor/mentees", mt)).body.mentees.some((m) => m.id === real.id));
    assert.equal((await get("/account/notifications", real.token)).body.items.length, 0);
    await User.updateOne({ _id: real.id }, { college: null });
  });
  test("nobody can lock others out of a shared demo account", async () => {
    const t = await demo("priya", "student");
    assert.equal((await post("/account/password", { currentPassword: DEMO_PASSWORD, newPassword: "Hijacked1" }, t)).status, 403);
    assert.equal((await put("/account/settings", { name: "Vandal" }, t)).status, 403);
    assert.equal((await del("/account", { password: DEMO_PASSWORD }, t)).status, 403);
    assert.ok(await demo("priya", "student"));
  });
  test("the demo domain can't be used to sign up", async () => {
    assert.equal((await post("/auth/register", { name: "Sneaky", email: `sneaky@${DOMAIN}`, password: PASSWORD })).status, 400);
    assert.equal((await post("/auth/email-link", { name: "Sneaky", email: `sneaky@${DOMAIN}` })).status, 400);
  });
});

describe("privacy is the default", () => {
  test("new accounts are hidden from recruiters unless they say yes", async () => {
    const u = await signUp("Quiet Qadir");
    assert.equal(u.user.openToRecruiters, false);
    const sent = await post("/auth/email-link", { email: "quiet.link@test.dev", name: "Quiet Link" });
    const v = await post("/auth/email-link/verify", { token: new URL(sent.body.devLoginUrl).searchParams.get("token") });
    assert.equal(v.body.user.openToRecruiters, false);
  });
});

describe("account ownership", () => {
  test("proving you own the email shuts out whoever registered it first", async () => {
    const squatter = await signUp("Squatter", { email: "victim@test.dev" });
    const sent = await post("/auth/email-link", { email: "victim@test.dev" });
    const owner = await post("/auth/email-link/verify", { token: new URL(sent.body.devLoginUrl).searchParams.get("token") });
    assert.equal(owner.status, 200);
    assert.equal((await get("/auth/me", squatter.token)).status, 401);
    assert.notEqual((await post("/auth/login", { email: "victim@test.dev", password: PASSWORD })).status, 200);
    // Once proven, a password the owner sets survives later sign-ins
    await post("/account/password", { newPassword: "Own3rPass" }, owner.body.token);
    const again = await post("/auth/email-link", { email: "victim@test.dev" });
    await post("/auth/email-link/verify", { token: new URL(again.body.devLoginUrl).searchParams.get("token") });
    assert.equal((await post("/auth/login", { email: "victim@test.dev", password: "Own3rPass" })).status, 200);
  });
  test("email verification needs both the link and the right session", async () => {
    const a = await signUp("Verify Vani");
    const b = await signUp("Other Omar");
    assert.equal(a.user.emailVerified, false);
    const sent = await post("/auth/verify-email/send", {}, a.token);
    const token = new URL(sent.body.devVerifyUrl).searchParams.get("token");
    assert.equal((await post("/auth/verify-email/send", {}, a.token)).status, 429);
    assert.equal((await post("/auth/verify-email", { token })).status, 401);
    assert.equal((await post("/auth/verify-email", { token }, b.token)).status, 400);
    assert.equal((await post("/auth/verify-email", { token }, a.token)).body.user.emailVerified, true);
  });
  test("production says so when reset emails can't be sent", async () => {
    process.env.NODE_ENV = "production";
    try {
      assert.equal((await post("/auth/forgot", { email: real.email })).status, 503);
    } finally {
      delete process.env.NODE_ENV;
    }
  });
  test("the GitHub callback rejects a state that didn't start in this browser", async () => {
    Object.assign(process.env, { GITHUB_CLIENT_ID: "id", GITHUB_CLIENT_SECRET: "s" });
    try {
      const start = await fetch(`${apiUrl()}/auth/github/start`, { redirect: "manual" });
      assert.match(start.headers.get("set-cookie"), /pf_gh_state=.*HttpOnly/i);
      const state = new URL(start.headers.get("location")).searchParams.get("state");
      const visit = (headers) => fetch(`${apiUrl()}/auth/github/callback?state=${state}`, { redirect: "manual", headers }).then((r) => r.headers.get("location"));
      assert.match(await visit({}), /github_state/);
      assert.match(await visit({ cookie: start.headers.get("set-cookie").split(";")[0] }), /github_denied/); // passed the state check
    } finally {
      delete process.env.GITHUB_CLIENT_ID;
      delete process.env.GITHUB_CLIENT_SECRET;
    }
  });
});

describe("scores come from the server", () => {
  const score = async (t) => (await get("/dashboard", t)).body.metrics;

  test("a topic quiz hides its answers, locks each pick and is graded here", async () => {
    const u = await signUp("Quiz Qi");
    const subjects = (await get("/ai/practice/quiz/subjects", u.token)).body.subjects;
    const q = (await post("/ai/practice/quiz", { subjects: [subjects[0].name], count: 5 }, u.token)).body;
    assert.equal(q.questions.length, 5);
    assert.ok(q.questions.every((x) => !("answerIndex" in x) && !("explanation" in x)));
    const stored = await Quiz.findById(q.id);
    let last;
    for (let i = 0; i < 5; i++) {
      const right = stored.questions[i].answerIndex;
      const choice = i < 4 ? right : (right + 1) % stored.questions[i].options.length;
      last = await post(`/ai/practice/quiz/${q.id}/answer`, { index: i, choice }, u.token);
      if (i === 0) assert.equal((await post(`/ai/practice/quiz/${q.id}/answer`, { index: 0, choice }, u.token)).status, 409);
    }
    assert.equal(last.body.result.score, 80);
    assert.equal((await score(u.token)).assessmentScore, 80);
    assert.equal((await get("/ai/practice/quiz/subjects", u.token)).body.subjects[0].best, 80);
  });
  test("invented totals and other people's tests are refused", async () => {
    const u = await signUp("Cheater Chen");
    assert.equal((await post("/ai/practice/mcq/submit", { topic: "JS", correct: 500, total: 1 }, u.token)).status, 400);
    const q = (await post("/ai/practice/quiz", { subjects: ["Data Structures"] }, real.token)).body;
    assert.equal((await post("/ai/practice/mcq/submit", { id: q.id, answers: [] }, u.token)).status, 404);
    assert.equal((await post("/ai/interview/complete", { mode: "HR", scores: [100, 100] }, u.token)).status, 404);
    assert.equal((await get("/dashboard", u.token)).body.employability, 0);
  });
  test("sample AI results are shown but never counted", async () => {
    const u = await signUp("Sample Sam");
    await post("/ai/skill-gap", { role: "Data Analyst" }, u.token);
    const code = await post("/ai/practice/evaluate", { problem: { title: "X" }, code: "asdf qwer zxcv ".repeat(10) }, u.token);
    assert.equal(code.body._mock, true);
    const iv = (await post("/ai/interview/questions", { count: 1 }, u.token)).body;
    const done = await post("/ai/interview/evaluate", { id: iv.id, index: 0, answer: "I built an app with my team." }, u.token);
    assert.equal(done.body.done, true);
    assert.equal(done.body.counted, false);
    const m = await score(u.token);
    assert.deepEqual([m.skillReadiness, m.codingScore, m.interviewReadiness, m.communicationScore], [0, 0, 0, 0]);
  });
  test("an interview is graded question by question and can't be replayed", async () => {
    const u = await signUp("Interview Ira");
    const iv = (await post("/ai/interview/questions", { count: 2 }, u.token)).body;
    assert.equal(iv.questions.length, 2);
    const answer = (index, t = u.token) => post("/ai/interview/evaluate", { id: iv.id, index, answer: "I led the migration and cut load time by 40%." }, t);
    assert.equal((await answer(1)).status, 409, "no skipping ahead");
    assert.equal((await answer(0, real.token)).status, 404);
    assert.equal((await answer(0)).status, 200);
    assert.equal((await answer(0)).status, 409);
    assert.equal((await answer(1)).body.done, true);
    const saved = await Interview.findById(iv.id);
    assert.equal(saved.turns[0].answer, "I led the migration and cut load time by 40%.");
    assert.ok(saved.finishedAt);
  });
  test("scores already stored out of range are capped", async () => {
    const u = await signUp("Legacy Lee");
    await User.updateOne({ _id: u.id }, { $push: { activities: { kind: "mcq", title: "old", score: 50000 } } });
    assert.equal((await score(u.token)).assessmentScore, 100);
  });
});

describe("verified skills are actually checked", () => {
  const finish = async (u, repoUrl) => {
    const rec = (await post("/projects/recommend", {}, u.token)).body.recommendations[0];
    const { project } = (await post("/projects", { project: { ...rec, repoUrl } }, u.token)).body;
    for (let i = 0; i < project.milestones.length; i++) await patch(`/projects/${project._id}/milestones/${i}`, { done: true }, u.token);
    return post(`/projects/${project._id}/complete`, {}, u.token);
  };
  const withGitHub = async (repo, run) => {
    const original = globalThis.fetch;
    globalThis.fetch = (url, o) => (String(url).startsWith("https://api.github.com/") ? Promise.resolve(Response.json(repo.body ?? {}, { status: repo.status ?? 200 })) : original(url, o));
    try {
      return await run();
    } finally {
      globalThis.fetch = original;
    }
  };

  test("a made-up link only counts as evidence", async () => {
    const r = await finish(await signUp("Claim Clara"), "https://nope.invalid");
    assert.equal(r.body.project.status, "completed");
    assert.equal(r.body.verified, false);
    assert.ok(r.body.reason);
  });
  test("the repository must belong to the student's own GitHub account", async () => {
    const u = await signUp("Owner Om");
    await User.updateOne({ _id: u.id }, { "providers.github": "42" });
    const other = await withGitHub({ body: { owner: { id: 7 }, size: 10 } }, () => finish(u, "https://github.com/someone/app"));
    assert.equal(other.body.verified, false);
    const id = other.body.project._id;
    const own = await withGitHub({ body: { owner: { id: 42 }, size: 10 } }, () => post(`/projects/${id}/evidence`, {}, u.token));
    assert.equal(own.body.verified, true);
    // Swapping the link afterwards drops the badge until it's checked again
    await patch(`/projects/${id}`, { repoUrl: "https://github.com/else/where" }, u.token);
    assert.equal((await get("/projects/vault", u.token)).body.verifiedCount, 0);
  });
  test("old unchecked badges are downgraded at start-up", async () => {
    const u = await signUp("Old Olga");
    await User.updateOne({ _id: u.id }, { skillVault: [{ skill: "React", status: "verified" }, { skill: "Go", status: "verified", checkedAt: new Date() }] });
    await migrate();
    const vault = (await User.findById(u.id)).skillVault;
    assert.deepEqual(vault.map((v) => v.status), ["evidence", "verified"]);
  });
});

describe("odd input gets a clear answer, not a crash", () => {
  test("no server errors", async () => {
    const replies = await Promise.all([
      post("/ai/interview/evaluate", { question: "x", answer: 42 }, real.token),
      post("/ai/interview/evaluate", { id: { $ne: null }, index: 0, answer: "hi" }, real.token),
      post("/ai/skill-gap", { role: { a: 1 }, company: ["x"], resumeText: 5 }, real.token),
      post("/ai/practice/evaluate", { problem: "x", code: {} }, real.token),
      post("/ai/practice/mcq/submit", undefined, real.token),
      get("/recruiter/candidates?q=a&q=b&sort=constructor&skill[x]=1", recruiter.token),
      post("/recruiter/jobs", { title: { x: 1 } }, recruiter.token),
      patch(`/recruiter/pipeline/${real.id}`, { status: "interview", interviewAt: "soon" }, recruiter.token),
    ]);
    for (const [i, r] of replies.entries()) assert.ok(r.status < 500, `reply ${i}: ${r.status}`);
  });
});
