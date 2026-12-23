// Recruiter analytics come from stored totals. They must equal a count made student by student,
// stay inside the demo/real divide, and not read every student each time.
import { after, beforeEach, describe, mock, test } from "node:test";
import assert from "node:assert/strict";
import { get, patch, post, put, signUp, startApi } from "./harness.js";

const { default: User } = await import("../src/models/User.js");
const { default: Application } = await import("../src/models/Application.js");
const { default: TalentStats } = await import("../src/models/TalentStats.js");
const { candidateSummary } = await import("../src/services/metrics.js");
const { jobMatch } = await import("../src/services/matching.js");

const SKILLS = ["React.js", "Node", "Python", "SQL", "Docker"];
let recruiter, other, job, hidden;
const student = (i, extra = {}) => ({
  name: `Pool ${i}`,
  email: `pool${i}@test.dev`,
  passwordHash: "x",
  role: "student",
  openToRecruiters: true,
  targetRole: i % 2 ? "Backend Developer" : "Data Analyst",
  resume: { skills: SKILLS.filter((_, s) => (i * 7 + s * 3) % 5 < 2), education: [{ school: i % 3 ? "VIT" : "JNTU" }] },
  skillGap: { readiness: (i * 37) % 101 },
  activities: [{ kind: "coding", title: "x", score: (i * 53) % 101, detail: { status: "correct" } }],
  ...extra,
});
startApi(async () => {
  recruiter = await signUp("Totals Recruiter", { role: "recruiter" });
  other = await signUp("Other Recruiter", { role: "recruiter" });
  for (let i = 0; i < 40; i++) await User.create(student(i));
  hidden = await User.create(student(90, { openToRecruiters: false, resume: { skills: ["Rust"], education: [{ school: "IIT" }] } }));
  await User.create(student(91, { email: "pool91@demo.pathfinder.local" }));
  await User.create(student(92, { disabled: true }));
  job = (await post("/recruiter/jobs", { title: "Backend", role: "Backend Developer", skills: ["react", "SQL", "Go"] }, recruiter.token)).body.job;
});
beforeEach(() => TalentStats.deleteMany({}));
after(() => mock.restoreAll());

const analytics = async (who, query = "") => {
  const r = await get(`/recruiter/analytics${query}`, who.token);
  assert.equal(r.status, 200);
  return r.body;
};
/** The same numbers, counted one student at a time */
async function byHand(ids, forJob) {
  const all = (await User.find(ids)).map((u) => ({ ...candidateSummary(u) })).map((c) => ({ ...c, match: forJob ? jobMatch(c, forJob).score : c.employability }));
  const mean = (f) => Math.round(all.reduce((s, c) => s + f(c), 0) / all.length);
  return {
    talent: all.length,
    strong: all.filter((c) => c.match >= 70).length,
    match: mean((c) => c.match),
    averages: { ats: mean((c) => c.metrics.resumeScore), coding: mean((c) => c.metrics.codingScore), communication: mean((c) => c.metrics.communicationScore), employability: mean((c) => c.employability) },
    react: all.filter((c) => c.skills.includes("React.js")).length,
    top: all.filter((c) => c.employability >= 80).length,
  };
}
const OPEN = { role: "student", openToRecruiters: true, disabled: { $ne: true }, email: /@test\.dev$/ };

describe("recruiter analytics from stored totals", () => {
  test("equal a count made student by student, for the pool and for a job", async () => {
    for (const [query, forJob] of [["", null], [`?jobId=${job._id}`, job]]) {
      const d = await analytics(recruiter, query);
      const want = await byHand(OPEN, forJob);
      assert.deepEqual([d.totals.talent, d.totals.strongMatches, d.totals.avgRoleMatch, d.averages], [want.talent, want.strong, want.match, want.averages]);
      assert.equal(d.topSkills.find((s) => s.skill === "React.js").count, want.react);
      assert.equal(d.scoreBands[0].count, want.top);
      assert.equal(d.scoreBands.reduce((s, b) => s + b.count, 0), want.talent);
      assert.ok(!d.colleges.some((c) => c.college === "IIT"));
    }
  });
  test("a second visit doesn't go through the students again, for any recruiter", async () => {
    const first = await analytics(recruiter);
    const reads = mock.method(User, "aggregate");
    const again = await analytics(recruiter);
    await analytics(other);
    assert.equal(reads.mock.callCount(), 0);
    reads.mock.restore();
    assert.deepEqual(again, first);
  });
  test("a crowd arriving together adds up the pool once", async () => {
    const reads = mock.method(User, "aggregate");
    await Promise.all(Array.from({ length: 8 }, () => analytics(recruiter)));
    assert.equal(reads.mock.callCount(), 1);
    reads.mock.restore();
  });
  test("old totals are worked out again", async () => {
    await analytics(recruiter);
    const added = await User.create(student(93));
    assert.equal((await analytics(recruiter)).totals.talent, 40);
    await TalentStats.updateMany({}, { $set: { at: new Date(Date.now() - 6 * 60_000) } });
    assert.equal((await analytics(recruiter)).totals.talent, 41);
    await User.deleteOne({ _id: added._id });
  });
  test("hiring stages are always current, and only the recruiter's own", async () => {
    await analytics(recruiter);
    const [a, b] = await User.find(OPEN).limit(2);
    await patch(`/recruiter/pipeline/${a._id}`, { status: "hired" }, recruiter.token);
    await patch(`/recruiter/pipeline/${b._id}`, { status: "rejected" }, recruiter.token);
    const mine = await analytics(recruiter);
    const stage = (d, s) => d.funnel.find((f) => f.status === s).count;
    assert.deepEqual([stage(mine, "hired"), stage(mine, "rejected"), stage(mine, "new"), mine.totals.hireRate], [1, 1, 38, 50]);
    assert.equal(stage(await analytics(other), "hired"), 0);
  });
  test("a hidden student counts only for the recruiter they applied to", async () => {
    await Application.create({ job: job._id, recruiter: recruiter.user._id, student: hidden._id });
    const mine = await analytics(recruiter);
    assert.equal(mine.totals.talent, 41);
    assert.ok(mine.topSkills.concat(mine.colleges).some((x) => x.college === "IIT"));
    assert.equal((await analytics(other)).totals.talent, 40);
  });
  test("a student who hides, or is suspended, stops counting at once", async () => {
    const u = await signUp("Shy Student", { openToRecruiters: true });
    assert.equal((await analytics(other)).totals.talent, 41);
    await put("/account/settings", { openToRecruiters: false }, u.token);
    assert.equal((await analytics(other)).totals.talent, 40);
    const doc = await User.findOne({ email: "pool5@test.dev" });
    doc.disabled = true;
    await doc.save();
    assert.equal((await analytics(other)).totals.talent, 39);
  });
});
