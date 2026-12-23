// The core student journeys, end to end against a real (in-memory) database.
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { del, get, patch, post, put, signUp, startApi } from "./harness.js";

const { default: User } = await import("../src/models/User.js");
const { buildPlan, pace, studyMinutes, withProgress } = await import("../src/services/plan.js");
const { jobMatch, normSkill } = await import("../src/services/matching.js");
const { addDays, dayOf } = await import("../src/services/day.js");

startApi();

const RESUME = {
  personal: { name: "Meena Iyer", email: "meena@test.dev", phone: "+91 90000 00001", summary: "Final-year student building web apps with React and Node.js." },
  skills: ["React.js", "Node", "MongoDB", "Git"],
  experience: [],
  projects: [{ name: "Notes app", tech: "React", bullets: ["Built a notes app used by 120 classmates"] }],
  education: [{ degree: "B.Tech", school: "VIT" }],
  certifications: [],
};

describe("1. getting started", () => {
  test("the skill gap reads the saved resume when nothing is pasted", async () => {
    const u = await signUp("Meena Iyer", { profile: { targetRole: "Full Stack Developer", interests: ["Web Development"], onboarded: true } });
    await put("/resume", { resume: RESUME }, u.token);
    const { prompt } = (await import("../src/services/prompts.js")).skillGap({ role: "x", level: "beginner", resumeText: "React.js Node", interests: ["Web Development"] });
    assert.match(prompt, /Interests: Web Development/);
    const r = await post("/ai/skill-gap", {}, u.token);
    assert.equal(r.status, 200);
    assert.equal(r.body.role, "Full Stack Developer");
    const roadmap = await post("/ai/roadmap", {}, u.token);
    assert.ok(roadmap.body.roadmap.stages.length >= 3);
  });
});

describe("2. practise with results the server checked", () => {
  const SOLUTION = "function containsDuplicate(nums) { return new Set(nums).size !== nums.length; }";
  test("drafts are kept; a JavaScript solve is re-run here before it counts", async () => {
    const u = await signUp("Coder Kiran");
    assert.equal((await put("/bank/contains-duplicate", { language: "javascript", code: "// draft" }, u.token)).status, 200);
    assert.equal((await get("/bank", u.token)).body.progress["contains-duplicate"].code.javascript, "// draft");

    const wrong = await post("/bank/contains-duplicate/solve", { language: "javascript", code: "function containsDuplicate() { return false; }" }, u.token);
    assert.equal(wrong.status, 422);
    const ok = await post("/bank/contains-duplicate/solve", { language: "javascript", code: SOLUTION }, u.token);
    assert.equal(ok.body.verified, true);
    await post("/bank/contains-duplicate/solve", { language: "javascript", code: SOLUTION }, u.token); // solving again doesn't count twice

    const d = (await get("/dashboard", u.token)).body;
    assert.equal(d.counts.solved, 1);
    assert.equal(d.metrics.codingScore, 70);
  });
  const settled = async (u, id) => {
    for (let i = 0; i < 300; i++) {
      const p = (await get("/bank", u.token)).body.progress[id];
      if (p.check?.status !== "checking") return p;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error("the check never finished");
  };
  const ANAGRAM = "def is_anagram(s, t):\n    return sorted(s) == sorted(t)";
  test("a Python solve is re-run here too, and counts once it passes", async () => {
    const u = await signUp("Python Pia");
    const r = await post("/bank/valid-anagram/solve", { language: "python", code: ANAGRAM }, u.token);
    assert.deepEqual([r.body.verified, r.body.checking], [false, true]);
    const p = await settled(u, "valid-anagram");
    assert.deepEqual([p.verified, p.check.status], [true, "passed"]);
    await post("/bank/valid-anagram/solve", { language: "python", code: ANAGRAM }, u.token); // solving again doesn't count twice
    await settled(u, "valid-anagram");
    const d = (await get("/dashboard", u.token)).body;
    assert.deepEqual([d.counts.solved, d.metrics.codingScore], [1, 70]);
  });
  test("a Python solution that fails here is no longer solved and never scores", async () => {
    const u = await signUp("Python Wrong");
    await post("/bank/valid-anagram/solve", { language: "python", code: "def is_anagram(s, t):\n    return True" }, u.token);
    const p = await settled(u, "valid-anagram");
    assert.deepEqual([p.solvedAt, p.verified, p.check.status], [null, false, "failed"]);
    assert.match(p.check.error, /Wrong answer/);
    assert.equal((await get("/dashboard", u.token)).body.metrics.codingScore, 0);
  });
  test("with the Python judge off, solves are kept but don't score", async () => {
    process.env.PYTHON_JUDGE = "off";
    try {
      const u = await signUp("Python Off");
      const r = await post("/bank/valid-anagram/solve", { language: "python", code: ANAGRAM }, u.token);
      assert.deepEqual([r.body.verified, r.body.checking], [false, false]);
      const d = (await get("/dashboard", u.token)).body;
      assert.deepEqual([d.counts.practice, d.metrics.codingScore], [1, 0]);
    } finally {
      delete process.env.PYTHON_JUDGE;
    }
  });
  test("unknown problems and oversized code are refused", async () => {
    const u = await signUp("Edge Esha");
    assert.equal((await put("/bank/nope", { language: "javascript", code: "" }, u.token)).status, 404);
    assert.equal((await put("/bank/__proto__", { language: "javascript", code: "" }, u.token)).status, 404);
    assert.equal((await put("/bank/two-sum", { language: "ruby", code: "" }, u.token)).status, 400);
    assert.equal((await put("/bank/two-sum", { language: "javascript", code: "x".repeat(20_001) }, u.token)).status, 400);
  });
  test("an AI code review is saved and can be read again from the history", async () => {
    const u = await signUp("Review Ravi");
    await post("/ai/practice/evaluate", { problem: { title: "Reverse a string", description: "Reverse it" }, code: "const r = (s) => [...s].reverse().join('');" }, u.token);
    const { items } = (await get("/progress/history?track=coding", u.token)).body;
    assert.equal(items.length, 1);
    const a = await get(`/progress/attempts/${items[0].attempt}`, u.token);
    assert.equal(a.body.data.code, "const r = (s) => [...s].reverse().join('');");
    assert.equal((await get(`/progress/attempts/${items[0].attempt}`, (await signUp("Nosy Nia")).token)).status, 404);
  });
});

describe("3. mock interviews are kept", () => {
  test("an unfinished interview can be picked up again, then reviewed", async () => {
    const u = await signUp("Talker Tara");
    const iv = (await post("/ai/interview/questions", { count: 2, mode: "Behavioral" }, u.token)).body;
    await post("/ai/interview/evaluate", { id: iv.id, index: 0, answer: "I organised our college fest for 2,000 people." }, u.token);
    let list = (await get("/ai/interviews", u.token)).body.interviews;
    assert.equal(list[0].answered, 1);
    assert.equal(list[0].finishedAt, undefined);
    const resumed = (await get(`/ai/interviews/${iv.id}`, u.token)).body;
    assert.equal(resumed.turns[0].answer, "I organised our college fest for 2,000 people.");
    await post("/ai/interview/evaluate", { id: iv.id, index: resumed.answered, answer: "We split the work into four teams." }, u.token);
    list = (await get("/ai/interviews", u.token)).body.interviews;
    assert.ok(list[0].finishedAt);
    assert.equal((await del(`/ai/interviews/${iv.id}`, undefined, u.token)).status, 200);
    assert.equal((await get("/ai/interviews", u.token)).body.interviews.length, 0);
  });
});

describe("4 & 5. resume to recruiter, and jobs", () => {
  let student, recruiter, jobId;
  before(async () => {
    recruiter = await signUp("Hiring Hema", { role: "recruiter" });
    await put("/account/settings", { company: "Acme Labs" }, recruiter.token);
    student = await signUp("Meena Iyer", { email: "meena2@test.dev", profile: { targetRole: "Full Stack Developer", onboarded: true } });
    const job = await post("/recruiter/jobs", { title: "Junior Web Developer", role: "Full Stack Developer", skills: "React, Node.js, TypeScript", type: "Internship", pay: "25k", description: "Ship features." }, recruiter.token);
    jobId = job.body.job._id;
  });

  test("a hidden student doesn't show up, and can't apply without a resume", async () => {
    assert.equal((await get("/recruiter/candidates", recruiter.token)).body.candidates.length, 0);
    assert.equal((await get("/jobs", student.token)).body.needsResume, true, "the page can say so before a note is written");
    const r = await post(`/jobs/${jobId}/apply`, {}, student.token);
    assert.equal(r.body.needsResume, true);
  });
  test("jobs are ranked by fit and show what's missing", async () => {
    await put("/resume", { resume: RESUME }, student.token);
    const { jobs } = (await get("/jobs", student.token)).body;
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].company, "Acme Labs");
    assert.deepEqual(jobs[0].match.matched, ["React", "Node.js"]);
    assert.deepEqual(jobs[0].match.missing, ["TypeScript"]);
    assert.equal((await get("/jobs?q=nothing-like-this", student.token)).body.jobs.length, 0);
  });
  test("missing skills can go straight onto the roadmap, once", async () => {
    const r = await post(`/jobs/${jobId}/roadmap`, {}, student.token);
    assert.deepEqual(r.body.added, ["TypeScript"]);
    assert.equal((await post(`/jobs/${jobId}/roadmap`, {}, student.token)).status, 409);
    const me = (await get("/auth/me", student.token)).body.user;
    assert.equal(me.roadmap.stages.at(-1).topics[0].title, "TypeScript");
  });
  test("applying shares the profile with that recruiter only; the student follows the stage", async () => {
    assert.equal((await post(`/jobs/${jobId}/apply`, { note: "Keen to learn TypeScript on the job." }, student.token)).status, 201);
    assert.equal((await post(`/jobs/${jobId}/apply`, {}, student.token)).status, 409);

    const pool = (await get("/recruiter/candidates?applied=1", recruiter.token)).body.candidates;
    assert.equal(pool.length, 1);
    assert.equal(pool[0].applications[0].note, "Keen to learn TypeScript on the job.");
    const other = await signUp("Other Recruiter", { role: "recruiter" });
    assert.equal((await get("/recruiter/candidates", other.token)).body.candidates.length, 0);

    const bell = (await get("/account/notifications", recruiter.token)).body;
    assert.equal(bell.items[0].status, "application");

    let apps = (await get("/jobs/applications", student.token)).body.applications;
    assert.equal(apps[0].stage, "applied");
    await patch(`/recruiter/pipeline/${student.id}`, { status: "interview", interviewAt: "2031-03-01T10:00:00Z", interviewMode: "Online" }, recruiter.token);
    apps = (await get("/jobs/applications", student.token)).body.applications;
    assert.equal(apps[0].stage, "interview");
    assert.equal(apps[0].interviewMode, "Online");
  });
  test("closing a job hides it from students; withdrawing hides the student again", async () => {
    await patch(`/recruiter/jobs/${jobId}`, { closed: true }, recruiter.token);
    assert.equal((await get("/jobs", student.token)).body.jobs.length, 0);
    assert.equal((await get("/jobs/applications", student.token)).body.applications[0].closed, true);
    assert.equal((await get("/recruiter/jobs", recruiter.token)).body.jobs[0].applicants, 1);
    await del(`/jobs/${jobId}/apply`, undefined, student.token);
    assert.equal((await get("/recruiter/candidates", recruiter.token)).body.candidates.length, 0);
  });
});

describe("matching", () => {
  test("skill names are compared loosely", () => {
    assert.equal(normSkill("React.js"), normSkill("react"));
    assert.equal(normSkill("ReactJS"), normSkill("React"));
    assert.equal(normSkill("Node.js"), normSkill("NodeJS"));
    assert.notEqual(normSkill("C++"), normSkill("C#"));
    assert.equal(normSkill("JS"), "js");
  });
  test("a perfect skill match with matching role scores high", () => {
    const c = { skills: ["Java", "SQL"], targetRole: "Backend Developer", employability: 80 };
    assert.equal(jobMatch(c, { skills: ["java", "sql"], role: "Backend Developer" }).score, 94);
  });
});

describe("today's plan", () => {
  const day = "2026-12-21"; // a Monday
  const base = { studyWindow: { start: "19:00", end: "20:00", days: ["Mon", "Tue"] }, activities: [], activeDays: [] };

  test("a brand-new student starts with the skill gap and the roadmap", () => {
    const plan = buildPlan(base, { day });
    assert.deepEqual(plan.tasks.slice(0, 2).map((t) => t.kind), ["skillgap", "roadmap"]);
    assert.ok(plan.tasks.reduce((s, t) => s + t.minutes, 0) <= 60);
  });
  test("it fits the study window and gives days off a single small task", () => {
    assert.equal(studyMinutes(base, day), 60);
    assert.equal(studyMinutes({ studyWindow: { start: "23:00", end: "01:00", days: [] } }, day), 120);
    const off = buildPlan(base, { day: "2026-12-23" });
    assert.equal(off.restDay, true);
    assert.equal(off.tasks.length, 1);
  });
  test("the next lesson and the weakest practice come first, and tick off from real activity", () => {
    const u = {
      ...base,
      studyWindow: { start: "18:00", end: "21:00", days: [] },
      skillGap: { readiness: 50 },
      roadmap: { stages: [{ title: "Basics", topics: [{ title: "Closures", done: true }, { title: "Promises", done: false }] }] },
      activities: [{ kind: "coding", score: 90, createdAt: new Date("2026-12-20T10:00:00Z") }],
    };
    const plan = buildPlan(u, { day });
    assert.equal(plan.tasks[0].title, "Lesson: Promises");
    assert.equal(plan.tasks[1].kind, "mcq"); // never tried, so ahead of coding
    u.activities.push({ kind: "mcq", score: 40, createdAt: new Date("2026-12-21T05:00:00Z") });
    u.roadmap.stages[0].topics[1].done = true;
    const ticked = withProgress(plan, u);
    assert.equal(ticked.tasks[0].done, true);
    assert.equal(ticked.tasks[1].done, true);
    assert.equal(ticked.done, 2);
  });
  test("pace says whether the target date is realistic", () => {
    const topics = Array.from({ length: 8 }, (_, i) => ({ title: `T${i}`, done: i < 2, completedAt: new Date("2026-12-15T10:00:00Z") }));
    const u = { targetDate: addDays(day, 14), roadmap: { stages: [{ topics }] } };
    const p = pace(u, day);
    assert.equal(p.left, 6);
    assert.equal(p.needed, 3);
    assert.equal(p.status, "behind");
    assert.equal(pace({ ...u, targetDate: addDays(day, -1) }, day).status, "passed");
  });

  test("the API plans today once and keeps the target date", async () => {
    const u = await signUp("Planner Pooja");
    const plan = (await get("/progress/plan", u.token)).body;
    assert.equal(plan.day, dayOf());
    assert.equal(plan.done, 0);
    await post("/ai/skill-gap", { role: "Data Analyst" }, u.token);
    const again = (await get("/progress/plan", u.token)).body;
    assert.deepEqual(again.tasks.map((t) => t.id), plan.tasks.map((t) => t.id));
    assert.equal(again.tasks.find((t) => t.kind === "skillgap").done, true);

    assert.equal((await put("/progress/target", { targetDate: "2001-01-01" }, u.token)).status, 400);
    const t = await put("/progress/target", { targetDate: addDays(dayOf(), 60) }, u.token);
    assert.equal(t.body.pace.status, "no-roadmap");
    assert.equal((await get("/auth/me", u.token)).body.user.targetDate, addDays(dayOf(), 60));
  });
});

describe("progress over time", () => {
  test("weekly averages, a daily employability point and a paged history", async () => {
    const u = await signUp("Steady Sam");
    const now = new Date();
    await User.updateOne(
      { _id: u.id },
      { $push: { activities: { $each: [{ kind: "mcq", title: "Q1", score: 60, createdAt: now }, { kind: "mcq", title: "Q2", score: 80, createdAt: now }, { kind: "speech", title: "S", score: 70, createdAt: now }] } } }
    );
    await get("/dashboard", u.token);
    await get("/dashboard", u.token);
    const p = (await get("/progress", u.token)).body;
    assert.equal(p.weeks.length, 12);
    assert.equal(p.weeks.at(-1).quizzes, 70);
    assert.equal(p.weeks.at(-1).speaking, 70);
    assert.equal(p.weeks.at(-1).coding, null);
    assert.equal(p.employability.length, 1);
    const h = (await get("/progress/history?track=quizzes", u.token)).body;
    assert.deepEqual(h.items.map((i) => i.title), ["Q2", "Q1"]);
    assert.equal((await get("/progress", (await signUp("Rec Rita", { role: "recruiter" })).token)).status, 403);
  });
});

describe("language studio progress", () => {
  test("keeps the best score per phrase on the account", async () => {
    const u = await signUp("Lingo Lata");
    await put("/communication/languages/te", { index: 2, score: 80 }, u.token);
    await put("/communication/languages/te", { index: 2, score: 55 }, u.token);
    const s = (await get("/communication/languages", u.token)).body;
    assert.equal(s.scores.te["2"], 80);
    assert.equal(s.last, "te");
    assert.equal((await put("/communication/languages/__proto__", { index: 1, score: 1 }, u.token)).status, 400);
    assert.equal((await put("/communication/languages/te", { index: 999, score: 1 }, u.token)).status, 400);
  });
});

describe("long histories", () => {
  test("older activity moves to its own collection and still shows in history", async () => {
    const { ACTIVITY_LIMIT } = await import("../src/models/User.js");
    const before = ACTIVITY_LIMIT.value;
    ACTIVITY_LIMIT.value = 5;
    try {
      const u = await signUp("Busy Bala");
      const doc = await User.findById(u.id);
      for (let i = 0; i < 8; i++) doc.activities.push({ kind: "mcq", title: `Quiz ${i}`, score: 50 + i, createdAt: new Date(Date.now() - (8 - i) * 6e4) });
      await doc.save();
      assert.equal((await User.findById(u.id)).activities.length, 5);
      const h = (await get("/progress/history?track=quizzes", u.token)).body;
      assert.equal(h.total, 8);
      assert.deepEqual(h.items.map((i) => i.title), ["Quiz 7", "Quiz 6", "Quiz 5", "Quiz 4", "Quiz 3", "Quiz 2", "Quiz 1", "Quiz 0"]);
      assert.equal((await get("/progress", u.token)).body.total, 8);
    } finally {
      ACTIVITY_LIMIT.value = before;
    }
  });
});

describe("recruiter candidate list", () => {
  test("comes back in pages", async () => {
    const r = await signUp("Paging Pooja", { role: "recruiter" });
    const d = (await get("/recruiter/candidates?page=1", r.token)).body;
    assert.equal(d.page, 1);
    assert.ok(d.pages >= 1);
    assert.equal(typeof d.total, "number");
    assert.ok(d.candidates.length <= 24);
  });
});

describe("resume import", () => {
  test("turns pasted resume text into a draft without saving it", async () => {
    const u = await signUp("Import Indu");
    const text = "Indu Kumar\nindu@example.com | +91 91234 56789\n\nSkills\nPython, SQL, Pandas\n\nEducation\nB.Sc Statistics | XYZ College | 2021 - 2024";
    const r = await post("/resume/parse", { text }, u.token);
    assert.equal(r.status, 200);
    assert.equal(r.body.resume.personal.name, "Indu Kumar");
    assert.ok(r.body.resume.skills.includes("Pandas"));
    assert.equal(r.body.ai, false);
    const saved = (await get("/resume", u.token)).body.resume;
    assert.deepEqual(saved.skills, []);
    assert.equal((await post("/resume/parse", { text: "too short" }, u.token)).status, 400);
  });
});
