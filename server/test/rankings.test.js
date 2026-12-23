// The Jobs page remembers each student's ranking. It must never show them an old one.
import { describe, mock, test } from "node:test";
import assert from "node:assert/strict";
import { del, get, patch, post, put, signUp, startApi } from "./harness.js";

const { default: User } = await import("../src/models/User.js");
const { default: ExternalJob } = await import("../src/models/ExternalJob.js");
const { clearMarketCache, SOURCES } = await import("../src/services/jobFeeds/index.js");
const { jobMatch } = await import("../src/services/matching.js");
const { candidateSummary } = await import("../src/services/metrics.js");
const cache = await import("../src/services/cache.js");

const listing = (i, extra) => ({ source: SOURCES[0].id, sourceId: `r${i}`, title: `Live ${i}`, company: "Acme", role: "Backend Developer", skills: [["SQL", "Docker"], ["React"], ["Go", "SQL"]][i % 3], url: "https://example.com", fingerprint: `r${i}`, postedAt: new Date(Date.now() - i * 1000), fetchedAt: new Date(), ...extra });
let recruiter, student;
startApi(async () => {
  recruiter = await signUp("Rank Recruiter", { role: "recruiter" });
  student = await signUp("Rank Student");
  await ExternalJob.insertMany(Array.from({ length: 45 }, (_, i) => listing(i)));
  await clearMarketCache();
});
const resume = (skills) => put("/resume", { resume: { personal: { name: "Rank Student" }, skills, experience: [], projects: [], education: [], certifications: [] } }, student.token);
const jobs = async (query = "") => (await get(`/jobs${query}`, student.token)).body;

describe("remembered rankings", () => {
  test("the same answer the second time, page by page, without the student's whole record", async () => {
    await resume(["SQL"]);
    const first = [await jobs(), await jobs("?page=2")];
    const reads = mock.method(User, "findById");
    const again = [await jobs(), await jobs("?page=2")];
    assert.deepEqual(again, first);
    assert.equal(first[0].total, 45);
    assert.notDeepEqual(first[0].jobs, first[1].jobs);
    assert.ok(reads.mock.callCount() >= 2);
    reads.mock.restore();
    const me = candidateSummary(await User.findById(student.id));
    for (const j of first[0].jobs) assert.deepEqual(j.match, jobMatch(me, j));
  });
  test("a new skill changes the ranking at once", async () => {
    const before = await jobs();
    await resume(["React"]);
    const after = await jobs();
    assert.ok(after.jobs[0].skills.includes("React") && !before.jobs[0].skills.includes("React"));
  });
  test("a new, closed or deleted opening shows at once, and so does applying", async () => {
    await resume(["Elixir"]);
    assert.equal((await jobs("?source=platform")).total, 0);
    const { job } = (await post("/recruiter/jobs", { title: "Elixir Dev", skills: ["Elixir"] }, recruiter.token)).body;
    assert.deepEqual((await jobs()).jobs[0].applied, false);
    await post(`/jobs/${job._id}/apply`, {}, student.token);
    assert.deepEqual((await jobs()).jobs[0].applied, true);
    await del(`/jobs/${job._id}/apply`, null, student.token);
    assert.deepEqual((await jobs()).jobs[0].applied, false);
    await patch(`/recruiter/jobs/${job._id}`, { closed: true }, recruiter.token);
    assert.equal((await jobs("?source=platform")).total, 0);
    await patch(`/recruiter/jobs/${job._id}`, { closed: false }, recruiter.token);
    assert.equal((await jobs("?source=platform")).total, 1);
    const r = await User.findById(recruiter.id);
    r.disabled = true;
    await r.save();
    assert.equal((await jobs("?source=platform")).total, 0);
    r.disabled = false;
    await r.save();
    await del(`/recruiter/jobs/${job._id}`, null, recruiter.token);
    assert.equal((await jobs("?source=platform")).total, 0);
  });
  test("new listings show after a refresh, and filters keep to themselves", async () => {
    await ExternalJob.create(listing(100, { title: "Fresh Elixir", skills: ["Elixir"], postedAt: new Date() }));
    await clearMarketCache();
    assert.equal((await jobs()).jobs[0].title, "Fresh Elixir");
    assert.equal((await jobs("?q=fresh")).total, 1);
    assert.equal((await jobs("?sort=new")).total, 46);
    assert.equal((await jobs("?q=nothing-like-this")).total, 0);
  });
  test("only a few pages are remembered per student", async () => {
    for (let i = 0; i < 15; i++) await jobs(`?q=${i}`);
    assert.ok(Object.keys((await cache.read(`ranked:${student.id}`)).pages).length <= 8);
  });
});
