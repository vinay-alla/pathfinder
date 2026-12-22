// Golden-set tests for the deterministic ATS scorer (src/services/ats.js).
// See test/fixtures/resumes.js for the 27 resumes and why each band was chosen.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { ROLE_KEYWORDS, scoreResume } from "../src/services/ats.js";
import { GOLDEN } from "./fixtures/resumes.js";

const score = (id) => {
  const g = GOLDEN.find((x) => x.id === id);
  return scoreResume(structuredClone(g.resume), ROLE_KEYWORDS[g.role]);
};

describe("ATS golden set: each resume lands in its expected band", () => {
  assert.equal(GOLDEN.length, 27);
  for (const g of GOLDEN) {
    test(`${g.id} (${g.role}) → ${g.band[0]}-${g.band[1]}`, () => {
      const r = scoreResume(structuredClone(g.resume), ROLE_KEYWORDS[g.role]);
      assert.ok(r.score >= g.band[0] && r.score <= g.band[1], `${g.id} scored ${r.score}, expected ${g.band.join("-")}: ${g.why}`);
      // Structural guarantees on every report
      assert.equal(r.breakdown.reduce((s, b) => s + b.weight, 0), 100);
      assert.equal(r.score, Math.min(100, r.breakdown.reduce((s, b) => s + b.points, 0)));
      assert.ok(r.grade.letter);
    });
  }
});

describe("ATS invariants", () => {
  test("deterministic: same resume, same score", () => {
    for (const g of GOLDEN) assert.deepEqual(scoreResume(structuredClone(g.resume), ROLE_KEYWORDS[g.role]), scoreResume(structuredClone(g.resume), ROLE_KEYWORDS[g.role]));
  });
  test("quality ordering: strong > good writing > weak > contact only > empty", () => {
    const order = ["strong-software-engineer", "fresher-good-bullets-few-keywords", "fresher-weak-bullets", "contact-only", "empty"].map((id) => score(id).score);
    for (let i = 1; i < order.length; i++) assert.ok(order[i - 1] > order[i], `expected descending scores, got ${order.join(" > ")}`);
  });
  test("scoring against the wrong role costs at least 30 points", () => {
    assert.ok(score("strong-frontend").score - score("frontend-resume-wrong-role").score >= 30);
  });
  test("the top of the scale isn't crowded: good resumes are told apart from the best", () => {
    const top = ["strong-software-engineer", "strong-frontend", "good-data-analyst", "strong-devops", "good-cybersecurity", "outstanding-data-engineer", "good-android", "solid-frontend"].map((id) => score(id).score);
    assert.ok(Math.max(...top) - Math.min(...top) >= 20, `spread of ${top.join(", ")}`);
    assert.ok(top.filter((s) => s >= 96).length <= 2, `too many at the top: ${top.join(", ")}`);
    assert.ok(top.every((s) => s < 100));
  });
  test("no resume for the wrong role reaches 50, however well it's written", () => {
    for (const id of ["frontend-resume-wrong-role", "data-analyst-as-backend", "devops-as-designer", "mechanical-as-software"]) assert.ok(score(id).score < 50, `${id}: ${score(id).score}`);
    assert.ok(score("frontend-as-full-stack").score > score("frontend-resume-wrong-role").score + 20, "a neighbouring role is not a wrong one");
  });
  test("a keyword counts in full only when a bullet shows it in use", () => {
    const base = { personal: {}, skills: ["Docker"], experience: [], projects: [], education: [], certifications: [] };
    const kw = (r) => scoreResume(r, ["Docker"]);
    assert.deepEqual([kw(base).breakdown[0].score, kw(base).keywords.listedOnly], [50, ["Docker"]]);
    assert.equal(kw({ ...base, projects: [{ name: "x", tech: "Docker", bullets: [] }] }).breakdown[0].score, 100);
  });
  test("one repeated verb and missing contact details both cost points", () => {
    for (const id of ["same-verb-every-time", "strong-but-unreachable"]) assert.ok(score(id).score < score("strong-software-engineer").score, id);
  });
  test("keyword stuffing without experience stays below 60", () => assert.ok(score("keyword-stuffing").score < 60));
  test("an overlong resume scores below the same content kept concise", () => {
    assert.ok(score("too-long").score < score("strong-software-engineer").score);
    assert.ok(score("too-long").breakdown.find((b) => b.id === "formatting").score < 40);
  });
  test("adding a metric to every bullet raises the impact score", () => {
    const g = GOLDEN.find((x) => x.id === "fresher-weak-bullets");
    const better = structuredClone(g.resume);
    better.experience[0].bullets = better.experience[0].bullets.map((b, i) => `${b} for ${100 * (i + 1)} users`);
    const before = scoreResume(structuredClone(g.resume), ROLE_KEYWORDS[g.role]).breakdown.find((b) => b.id === "impact").score;
    const after = scoreResume(better, ROLE_KEYWORDS[g.role]).breakdown.find((b) => b.id === "impact").score;
    assert.ok(after > before);
  });
});
