// Skill demand from live listings, and the role vocabulary it rests on.
import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { get, startApi } from "./harness.js";

const { default: ExternalJob } = await import("../src/models/ExternalJob.js");
const { default: SkillDemand } = await import("../src/models/SkillDemand.js");
const { aggregateDemand, clearDemandCache, demandFor, levelOf, summarize, weekChange, weightByDemand } = await import("../src/services/skillDemand.js");
const { ROLE_KEYWORDS } = await import("../src/services/ats.js");
const { ROLE_NAMES, extractSkills } = await import("../src/services/skills.js");
const { addDays, dayOf } = await import("../src/services/day.js");
startApi();

const listing = (i, extra = {}) => ({ source: "arbeitnow", sourceId: `s${i}`, title: `Backend Developer ${i}`, company: `Co ${i % 3}`, location: "Berlin", role: "Backend Developer", skills: ["Java", ...(i % 2 ? ["Docker"] : [])], url: "https://www.arbeitnow.com/x", postedAt: new Date(), fetchedAt: new Date(), ...extra });
beforeEach(async () => {
  await Promise.all([ExternalJob.deleteMany(), SkillDemand.deleteMany()]);
  clearDemandCache();
});

describe("role vocabulary", () => {
  test("every role students can pick has its own keywords and a title pattern", () => {
    const src = fs.readFileSync(new URL("../../client/src/lib/constants.js", import.meta.url), "utf8");
    const roles = [.../ROLES = \[([\s\S]*?)\];/.exec(src)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    assert.equal(roles.length, 28);
    for (const r of roles) {
      assert.ok(ROLE_KEYWORDS[r]?.length >= 11, `${r} needs keywords`);
      assert.equal(new Set(ROLE_KEYWORDS[r]).size, ROLE_KEYWORDS[r].length, `${r} repeats a keyword`);
      assert.ok(ROLE_NAMES.includes(r), `${r} has no title pattern`);
    }
    assert.deepEqual(Object.keys(ROLE_KEYWORDS).filter((r) => !roles.includes(r)), []);
  });
  test("new skills are found as written, not as everyday words", () => {
    assert.deepEqual(extractSkills("Bring unity to the team, trust an oracle, and open windows to rust-free growth"), []);
    const found = extractSkills("C#, Unity, Google Cloud, embedded C/C++, smart contract work, S/4HANA, MS SQL Server and Apex");
    for (const s of ["C#", "Unity", "GCP", "Embedded C", "Smart Contracts", "SAP S/4HANA", "SQL Server", "Apex"]) assert.ok(found.includes(s), `${s} in ${found}`);
  });
});

describe("the figures", () => {
  test("one advert posted for several cities counts once", () => {
    const s = summarize([listing(1), listing(1, { sourceId: "b", location: "Munich" }), listing(2)]);
    assert.equal(s.listings, 2);
    assert.deepEqual(s.skills, [{ skill: "Java", n: 2, share: 100 }, { skill: "Docker", n: 1, share: 50 }]);
    assert.equal(s.locations.find((l) => l.name === "Munich").n, 1);
  });
  test("a role gets its own figures only with enough adverts; otherwise all jobs are used and it says so", async () => {
    await ExternalJob.insertMany(Array.from({ length: 24 }, (_, i) => listing(i, i < 4 ? { role: "Data Analyst", title: `Data Analyst ${i}`, skills: ["SQL"] } : {})));
    assert.deepEqual(await aggregateDemand(), { listings: 24, roles: 1 });
    const backend = await demandFor("Backend Developer");
    assert.deepEqual([backend.role, backend.listings, backend.skills[0].share], ["Backend Developer", 20, 100]);
    const analyst = await demandFor("Data Analyst");
    assert.deepEqual([analyst.role, analyst.asked, analyst.listings], ["", "Data Analyst", 24]);
    assert.equal(analyst.skills[0].change, null, "no history, no trend");
  });
  test("too few adverts, or old figures, means no figures", async () => {
    await ExternalJob.insertMany([listing(1), listing(2)]);
    await aggregateDemand();
    assert.deepEqual(await demandFor("Backend Developer"), { available: false });
    await SkillDemand.create({ day: addDays(dayOf(), -5), role: "", listings: 90, skills: [], at: new Date() });
    clearDemandCache();
    assert.equal((await demandFor("")).available, false);
  });
  test("the weekly change compares with last week's snapshot, through the public endpoint", async () => {
    const at = new Date();
    const snap = (day, share, n) => ({ day, role: "", listings: 100, sources: ["remotive"], skills: [{ skill: "Python", n, share }, { skill: "Rust", n: 2, share: 2 }], companies: [], locations: [], at });
    await SkillDemand.create([snap(addDays(dayOf(), -7), 25, 25), snap(dayOf(), 28, 28)]);
    const d = (await get("/market/demand?role=Data%20Analyst")).body;
    assert.deepEqual(d.skills.map((s) => [s.skill, s.level, s.change]), [["Python", "Medium", 12], ["Rust", "Low", null]]);
    assert.equal(d.sources[0].name, "Remotive");
    assert.equal(weekChange({ n: 9, share: 9 }, { n: 3, share: 3 }), null);
    assert.equal(levelOf(30), "High");
  });
  test("missing skills that employers want most move up", () => {
    const demand = { available: true, skills: [{ skill: "React", share: 45 }, { skill: "Docker", share: 20 }] };
    const missing = [{ skill: "GraphQL", priority: "medium" }, { skill: "Docker", priority: "medium" }, { skill: "React.js", priority: "medium", why: "x" }];
    assert.deepEqual(weightByDemand(missing, demand).map((m) => `${m.skill}:${m.priority}`), ["React.js:high", "Docker:medium", "GraphQL:medium"]);
    assert.equal(weightByDemand(missing, { available: false }), missing);
  });
});
