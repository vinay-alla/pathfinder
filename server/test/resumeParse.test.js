import { test } from "node:test";
import assert from "node:assert/strict";
import { parseResumeText } from "../src/services/resumeParse.js";

const SAMPLE = `Ananya Rao
ananya.rao@example.com | +91 98765 43210 | linkedin.com/in/ananya-rao | github.com/ananyarao

Summary
Final-year CSE student who builds full stack web apps.

Technical Skills
Languages: JavaScript, Python, Java
Frameworks: React, Node.js, Express

Experience
Software Intern | Acme Labs | Jun 2025 - Aug 2025
• Built a REST API in Node.js serving 2,000 daily requests
• Cut page load time by 40% with code splitting

Projects
Campus Connect | React, MongoDB
• Built a student forum used by 300 students

Education
B.Tech Computer Science | ABC Institute of Technology | 2022 - 2026 | CGPA 8.6/10

Certifications
AWS Cloud Practitioner`;

test("reads the common sections of a plain-text resume", () => {
  const r = parseResumeText(SAMPLE);
  assert.equal(r.personal.name, "Ananya Rao");
  assert.equal(r.personal.email, "ananya.rao@example.com");
  assert.match(r.personal.phone, /98765/);
  assert.match(r.personal.linkedin, /linkedin\.com\/in\/ananya-rao/);
  assert.match(r.personal.github, /github\.com\/ananyarao/);
  assert.match(r.personal.summary, /full stack/);
  for (const s of ["JavaScript", "Python", "React", "Node.js"]) assert.ok(r.skills.includes(s), s);
  assert.equal(r.experience.length, 1);
  assert.equal(r.experience[0].title, "Software Intern");
  assert.equal(r.experience[0].company, "Acme Labs");
  assert.equal(r.experience[0].end, "Aug 2025");
  assert.equal(r.experience[0].bullets.length, 2);
  assert.equal(r.projects[0].name, "Campus Connect");
  assert.match(r.projects[0].tech, /React/);
  assert.match(r.education[0].degree, /B\.Tech/);
  assert.match(r.education[0].school, /ABC Institute/);
  assert.match(r.education[0].score, /8\.6/);
  assert.deepEqual(r.certifications, ["AWS Cloud Practitioner"]);
});

test("copes with text that has no headings", () => {
  const r = parseResumeText("Just a line of text with Python and SQL in it");
  assert.deepEqual(r.experience, []);
  assert.ok(r.skills.includes("Python"));
});
