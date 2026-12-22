// Stored candidate summaries: they must always agree with the live calculation, and the
// database's ranking must agree with services/matching.js.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { get, patch, post, put, signUp, startApi } from "./harness.js";

const { default: User } = await import("../src/models/User.js");
const { cardOf, rankedPage, refreshOldCards } = await import("../src/services/candidates.js");
const { rescoreResumes } = await import("../src/services/migrate.js");
const { candidateSummary } = await import("../src/services/metrics.js");
const { jobMatch } = await import("../src/services/matching.js");

const SKILLS = ["React.js", "Node", "Python", "SQL", "Docker", "AWS", "C++", "Java", "MongoDB", "Git"];
const ROLES = ["Backend Developer", "Data Analyst", "Frontend Developer"];
let recruiter;

startApi(async () => {
  recruiter = await signUp("Ranking Recruiter", { role: "recruiter" });
  // 60 students with a fixed but uneven mix of skills, roles and scores
  for (let i = 0; i < 60; i++)
    await User.create({
      name: `Ranked ${String(i).padStart(2, "0")}`,
      email: `ranked${i}@test.dev`,
      passwordHash: "x",
      role: "student",
      openToRecruiters: true,
      targetRole: ROLES[i % 3],
      resume: { skills: SKILLS.filter((_, s) => (i * 7 + s * 3) % 5 < 2), education: [{ school: i % 2 ? "VIT" : "JNTU" }] },
      skillGap: { readiness: (i * 37) % 101 },
      activities: [{ kind: "coding", title: "x", score: (i * 53) % 101, detail: { status: "correct" } }],
    });
});

const pages = async (query = "") => {
  const first = (await get(`/recruiter/candidates?${query}`, recruiter.token)).body;
  const all = [...first.candidates];
  for (let p = 2; p <= first.pages; p++) all.push(...(await get(`/recruiter/candidates?${query}&page=${p}`, recruiter.token)).body.candidates);
  return { ...first, all };
};

describe("stored candidate summaries", () => {
  test("a save rebuilds the summary, and it never reaches the student's own page", async () => {
    const u = await signUp("Card Student");
    await put("/resume", { resume: { personal: { name: "Card Student" }, skills: ["Rust"], experience: [], projects: [], education: [], certifications: [] } }, u.token);
    const doc = await User.findOne({ name: "Card Student" });
    assert.deepEqual(doc.card.skillKeys, ["rust"]);
    assert.deepEqual(JSON.parse(JSON.stringify(doc.card)), JSON.parse(JSON.stringify(cardOf(doc))));
    assert.equal((await get("/auth/me", u.token)).body.user.card, undefined);
  });
  test("summaries from an older version are rebuilt at start-up", async () => {
    await User.collection.updateMany({ email: /^ranked[1-3]@/ }, { $unset: { card: 1 } });
    assert.equal(await refreshOldCards(), 3);
    assert.equal(await refreshOldCards(), 0);
  });
  test("saved resume scans from the old scale are scored again, once", async () => {
    const u = await User.findOne({ email: "ranked4@test.dev" });
    await User.collection.updateOne({ _id: u._id }, { $set: { resumeAts: { score: 99, role: "Backend Developer", suggestions: ["keep me"], keywords: { matched: ["SQL"], missing: ["Redis"] } } } });
    assert.equal(await rescoreResumes(), 1);
    const after = await User.findById(u._id);
    assert.ok(after.resumeAts.score < 50);
    assert.deepEqual([after.resumeAts.suggestions, after.card.metrics.resumeScore], [["keep me"], after.resumeAts.score]);
    assert.equal(await rescoreResumes(), 0);
  });
});

describe("ranking and paging in the database", () => {
  test("pages hold every student exactly once, in order", async () => {
    const { all, total } = await pages("q=ranked");
    assert.equal(total, 60);
    assert.equal(new Set(all.map((c) => c.id)).size, 60);
    assert.deepEqual(all.map((c) => c.rank), all.map((_, i) => i + 1));
    for (let i = 1; i < all.length; i++) assert.ok(all[i - 1].employability >= all[i].employability);
  });
  test("a job's match score is the same as jobMatch() works out", async () => {
    for (const body of [
      { title: "Backend", role: "Backend Developer", skills: ["react", "NodeJS", "SQL"] },
      { title: "No skills", role: "Data Analyst", skills: [] },
      { title: "No role", skills: ["C++", "Docker", "AWS", "git", "Kafka", "Go", "Rust"] },
      { title: "Awkward names", skills: ["$name", "Python"] },
    ]) {
      const { job } = (await post("/recruiter/jobs", body, recruiter.token)).body;
      const { all, recommended } = await pages(`jobId=${job._id}&sort=match&q=ranked`);
      const students = new Map((await User.find({ email: /^ranked/ })).map((u) => [String(u._id), candidateSummary(u)]));
      for (const c of all) assert.equal(c.roleMatch, jobMatch(students.get(c.id), job).score, `${body.title}: ${c.name}`);
      for (let i = 1; i < all.length; i++) assert.ok(all[i - 1].roleMatch >= all[i].roleMatch);
      assert.ok(Number.isInteger(recommended));
    }
  });
  test("filters by skill, college and hiring stage", async () => {
    const { all } = await pages("skill=python,react&college=VIT");
    assert.ok(all.length && all.every((c) => c.college === "VIT" && c.skills.includes("Python") && c.skills.includes("React.js")));
    const [first] = (await pages("q=ranked")).all;
    await patch(`/recruiter/pipeline/${first.id}`, { status: "shortlisted" }, recruiter.token);
    assert.deepEqual((await pages("status=shortlisted")).all.map((c) => c.id), [first.id]);
    assert.ok(!(await pages("status=new&q=ranked")).all.some((c) => c.id === first.id));
    const { board } = (await get("/recruiter/pipeline", recruiter.token)).body;
    assert.deepEqual(board.shortlisted.map((c) => c.id), [first.id]);
    assert.ok(board.new.every((c) => c.employability >= 60 || c.applications.length));
  });
  test("a page reads only the summary, never resumes or lessons", async () => {
    const [row] = await rankedPage({ role: "student" }, { limit: 1 });
    assert.deepEqual(Object.keys(row).sort(), ["_id", "card", "email", "openToRecruiters"].sort());
  });
});
