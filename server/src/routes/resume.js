import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { streamable } from "../middleware/streamable.js";
import { generateJSON } from "../services/llm/index.js";
import * as P from "../services/prompts.js";
import { ROLE_KEYWORDS, emptyResume, scoreResume } from "../services/ats.js";
import { COMPANY_NAMES, companyReadiness } from "../services/companies.js";
import { parseResumeText } from "../services/resumeParse.js";

const router = Router();
router.use(requireAuth);

const str = (v, max = 300) => (typeof v === "string" ? v.slice(0, max) : "");
const list = (v, max = 30) => (Array.isArray(v) ? v.slice(0, max) : []);

// Keep only known fields with sane lengths
function sanitize(r = {}) {
  const p = r.personal || {};
  return {
    personal: {
      name: str(p.name, 100),
      email: str(p.email, 120),
      phone: str(p.phone, 40),
      location: str(p.location, 100),
      linkedin: str(p.linkedin, 200),
      github: str(p.github, 200),
      summary: str(p.summary, 1200),
    },
    skills: list(r.skills, 60).map((s) => str(s, 50)).filter(Boolean),
    experience: list(r.experience, 10).map((e) => ({
      title: str(e.title, 100),
      company: str(e.company, 100),
      start: str(e.start, 30),
      end: str(e.end, 30),
      bullets: list(e.bullets, 8).map((b) => str(b, 400)),
    })),
    projects: list(r.projects, 10).map((x) => ({
      name: str(x.name, 100),
      tech: str(x.tech, 200),
      link: str(x.link, 200),
      bullets: list(x.bullets, 8).map((b) => str(b, 400)),
    })),
    education: list(r.education, 5).map((e) => ({
      degree: str(e.degree, 150),
      school: str(e.school, 150),
      start: str(e.start, 30),
      end: str(e.end, 30),
      score: str(e.score, 40),
    })),
    certifications: list(r.certifications, 20).map((c) => str(c, 150)).filter(Boolean),
  };
}

router.get("/", (req, res) => {
  res.json({
    resume: req.user.resume || emptyResume(req.user),
    ats: req.user.resumeAts || null,
    roles: Object.keys(ROLE_KEYWORDS),
  });
});

router.put("/", async (req, res) => {
  req.user.resume = sanitize(req.body.resume);
  req.user.markModified("resume");
  await req.user.save();
  res.json({ resume: req.user.resume });
});

// ---- Company readiness -------------------------------------------------------------
router.get("/companies", (req, res) => res.json({ companies: COMPANY_NAMES, dreamCompany: req.user.dreamCompany || "" }));

router.post("/readiness", (req, res) => {
  const company = str(req.body.company, 80).trim() || req.user.dreamCompany || COMPANY_NAMES[0];
  res.json(companyReadiness(req.user, company));
});

router.post("/score", async (req, res) => {
  const resume = sanitize(req.body.resume || req.user.resume || emptyResume(req.user));
  const role = req.body.role || req.user.targetRole || "Software Engineer";
  const jobDescription = str(req.body.jobDescription, 8000).trim();

  let keywords = ROLE_KEYWORDS[role] || ROLE_KEYWORDS["Software Engineer"];
  let keywordSource = "role";
  if (jobDescription) {
    const { prompt, fallback } = P.jdKeywords({ jobDescription, role });
    const r = await generateJSON(prompt, fallback);
    const extracted = [...new Set(list(r.keywords, 25).map((k) => str(k, 40).trim()).filter(Boolean))];
    if (extracted.length >= 5) {
      keywords = extracted;
      keywordSource = "job description";
    }
  }

  const report = scoreResume(resume, keywords);
  const { prompt, fallback } = P.resumeSuggestions({ role, report });
  const s = await generateJSON(prompt, fallback);

  const ats = { ...report, role, keywordSource, suggestions: list(s.suggestions, 8), mock: !!s._mock, createdAt: new Date() };
  req.user.resume = resume;
  req.user.resumeAts = ats;
  req.user.markModified("resume");
  req.user.activities.push({ kind: "resume", title: `ATS check: ${role}`, score: report.score });
  req.user.markActive();
  await req.user.save();
  res.json(ats);
});

router.post("/rewrite", streamable, async (req, res) => {
  const bullet = str(req.body.bullet, 400).trim();
  if (!bullet) return res.status(400).json({ error: "Bullet text is required" });
  const role = req.body.role || req.user.targetRole || "Software Engineer";
  const { prompt, fallback } = P.rewriteBullet({ bullet, role, context: str(req.body.context, 200) });
  const r = await generateJSON(prompt, fallback, req.ai("rewrites", "why"));
  res.json({ rewrites: list(r.rewrites, 5), why: r.why || "", mock: !!r._mock });
});

// Turns an existing resume's text into a draft for the builder. Nothing is saved: the student
// reviews the draft and keeps it, which saves it like any other edit.
router.post("/parse", async (req, res) => {
  const text = str(req.body.text, 30000).trim();
  if (text.length < 80) return res.status(400).json({ error: "That's too little text to read as a resume. Paste the whole resume, or upload a PDF that has selectable text." });
  const rules = parseResumeText(text);
  const { prompt, fallback } = P.parseResume({ text, fallback: rules });
  const r = await generateJSON(prompt, fallback);
  const draft = sanitize(r._mock ? rules : r);
  // Keep the account's email if the resume didn't have one
  if (!draft.personal.email) draft.personal.email = req.user.email || "";
  res.json({ resume: draft, ai: !r._mock });
});

export default router;
