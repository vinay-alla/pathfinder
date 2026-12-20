import { Router } from "express";
import mongoose from "mongoose";
import { requireAuth } from "../middleware/auth.js";
import Project from "../models/Project.js";
import { generateJSON } from "../services/llm/index.js";
import { DOMAINS, STACKS, recommendPrompt } from "../services/projects.js";
import { CATALOG } from "../services/projectCatalog.js";
import { emptyResume } from "../services/ats.js";
import { checkRepo } from "../services/repoProof.js";
import { isDemo } from "../services/demo.js";

const router = Router();
router.use(requireAuth);

const str = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");
const list = (v, n, max) => (Array.isArray(v) ? v.slice(0, n).map((x) => str(x, max)).filter(Boolean) : []);
const DIFFS = ["Beginner", "Intermediate", "Advanced"];

function cleanRec(p, ctx) {
  return {
    title: str(p.title, 120) || "Untitled project",
    summary: str(p.summary, 600),
    difficulty: DIFFS.includes(p.difficulty) ? p.difficulty : ctx.difficulty,
    domain: str(p.domain, 60) || ctx.domain,
    stack: ctx.stack,
    language: ctx.language,
    techTags: list(p.techTags, 8, 40),
    skills: list(p.skills, 6, 40),
    features: list(p.features, 6, 200),
    architecture: str(p.architecture, 1200),
    estimatedHours: Math.max(5, Math.min(200, Number(p.estimatedHours) || 40)),
    milestones: (Array.isArray(p.milestones) ? p.milestones : [])
      .slice(0, 12)
      .map((m) => ({ title: str(m.title, 120), detail: str(m.detail, 400) }))
      .filter((m) => m.title),
  };
}

async function findOwn(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ error: "Project not found" }), null;
  const p = await Project.findOne({ _id: req.params.id, user: req.user._id });
  if (!p) res.status(404).json({ error: "Project not found" });
  return p;
}

const validUrl = (u) => !u || /^https?:\/\/\S+\.\S+/i.test(u);

// Write (or refresh) Skill Vault entries for every skill a project proves
function upsertVault(user, project, status) {
  const done = project.milestones.filter((m) => m.done).length;
  const keep = (user.skillVault || []).filter((e) => String(e.project) !== String(project._id));
  const entries = project.skills.map((skill) => ({
    skill,
    project: project._id,
    projectTitle: project.title,
    status,
    repoUrl: project.repoUrl,
    demoUrl: project.demoUrl,
    milestonesDone: done,
    milestonesTotal: project.milestones.length,
    ...(status === "verified" && { checkedAt: new Date() }),
    updatedAt: new Date(),
  }));
  user.skillVault = [...keep, ...entries];
}

// A finished project verifies its skills once its repository checks out (demo projects are examples)
async function proveProject(user, project) {
  const proof = isDemo(user) ? { ok: true } : await checkRepo(user, project.repoUrl);
  upsertVault(user, project, proof.ok ? "verified" : "evidence");
  return { verified: proof.ok, ...(proof.reason && { reason: proof.reason }) };
}

// ---- Recommendation engine -------------------------------------------------------
router.get("/options", (_req, res) => res.json({ stacks: STACKS, domains: DOMAINS, difficulties: DIFFS }));

router.post("/recommend", async (req, res) => {
  const ctx = {
    stack: str(req.body.stack, 60) || STACKS[0],
    language: str(req.body.language, 40) || "TypeScript",
    domain: str(req.body.domain, 60) || DOMAINS[0],
    difficulty: DIFFS.includes(req.body.difficulty) ? req.body.difficulty : "Intermediate",
    keywords: str(req.body.keywords, 200).trim(),
    role: req.user.targetRole || "Software Engineer",
  };
  const { prompt, fallback } = recommendPrompt(ctx);
  const r = await generateJSON(prompt, fallback);
  let recs = (r.projects || []).map((p) => cleanRec(p, ctx)).filter((p) => p.milestones.length >= 3);
  if (recs.length < 2) recs = fallback().projects.map((p) => cleanRec(p, ctx));
  res.json({ recommendations: recs.slice(0, 4), mock: !!r._mock });
});

// ---- Catalog ---------------------------------------------------------------------------
router.get("/catalog", (_req, res) => res.json({ projects: CATALOG }));

// ---- GitHub: link a username and list public repositories ---------------------------------
const GH_USER = /^[a-z\d](?:[a-z\d]|-(?=[a-z\d])){0,38}$/i;
const repoCache = new Map(); // username -> { at, repos }; keeps us well inside GitHub's anonymous rate limit

router.put("/github", async (req, res) => {
  const username = str(req.body.username, 39).trim();
  if (username && !GH_USER.test(username)) return res.status(400).json({ error: "That isn't a valid GitHub username" });
  req.user.githubUsername = username;
  await req.user.save();
  res.json({ user: req.user.toPublic() });
});

router.get("/github/repos", async (req, res) => {
  const username = str(req.query.user, 39).trim() || req.user.githubUsername;
  if (!username) return res.status(400).json({ error: "Add your GitHub username first" });
  if (!GH_USER.test(username)) return res.status(400).json({ error: "That isn't a valid GitHub username" });
  const key = username.toLowerCase();
  const hit = repoCache.get(key);
  if (hit && Date.now() - hit.at < 10 * 60 * 1000) return res.json({ username, repos: hit.repos });
  try {
    const r = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=50`, {
      headers: { Accept: "application/vnd.github+json", "User-Agent": "Pathfinder", ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}) },
      signal: AbortSignal.timeout(8000),
    });
    if (r.status === 404) return res.status(404).json({ error: `GitHub user "${username}" wasn't found` });
    if (r.status === 403 || r.status === 429) return res.status(503).json({ error: "GitHub is rate-limiting requests. Try again in a few minutes." });
    if (!r.ok) return res.status(502).json({ error: "Couldn't reach GitHub. Try again." });
    const repos = (await r.json()).map((x) => ({
      name: x.name,
      url: x.html_url,
      description: x.description || "",
      language: x.language || "",
      stars: x.stargazers_count,
      fork: x.fork,
      topics: x.topics || [],
      homepage: x.homepage || "",
      updatedAt: x.pushed_at || x.updated_at,
    }));
    repoCache.set(key, { at: Date.now(), repos });
    if (repoCache.size > 500) repoCache.delete(repoCache.keys().next().value);
    res.json({ username, repos });
  } catch {
    res.status(502).json({ error: "Couldn't reach GitHub. Try again." });
  }
});

// ---- Library -------------------------------------------------------------------------
router.get("/", async (req, res) => {
  res.json({ projects: await Project.find({ user: req.user._id }).sort({ updatedAt: -1 }) });
});

router.post("/", async (req, res) => {
  const rec = req.body.project || {};
  const ctx = { stack: str(rec.stack, 60), language: str(rec.language, 40), domain: str(rec.domain, 60), difficulty: rec.difficulty };
  const clean = cleanRec(rec, ctx);
  if (clean.milestones.length < 3) return res.status(400).json({ error: "A project needs at least 3 milestones" });
  if (await Project.exists({ user: req.user._id, title: clean.title, status: "in_progress" }))
    return res.status(409).json({ error: "This project is already in your library" });
  const repoUrl = str(rec.repoUrl, 300), demoUrl = str(rec.demoUrl, 300);
  const links = { ...(validUrl(repoUrl) && { repoUrl }), ...(validUrl(demoUrl) && { demoUrl }) };
  const project = await Project.create({ ...clean, ...links, user: req.user._id });
  res.status(201).json({ project });
});

router.get("/vault", (req, res) => {
  // Group entries by skill; a skill is "verified" if a completed project with a checked repository proves it
  const bySkill = {};
  for (const e of req.user.skillVault || []) {
    const key = e.skill.toLowerCase();
    bySkill[key] ??= { skill: e.skill, status: "evidence", evidence: [] };
    bySkill[key].evidence.push(e);
    if (e.status === "verified") bySkill[key].status = "verified";
  }
  const skills = Object.values(bySkill).sort((a, b) => (b.status === "verified") - (a.status === "verified") || b.evidence.length - a.evidence.length);
  res.json({ skills, verifiedCount: skills.filter((s) => s.status === "verified").length });
});

router.get("/:id", async (req, res) => {
  const p = await findOwn(req, res);
  if (p) res.json({ project: p });
});

router.patch("/:id", async (req, res) => {
  const p = await findOwn(req, res);
  if (!p) return;
  for (const k of ["repoUrl", "demoUrl"]) {
    if (req.body[k] === undefined) continue;
    const v = str(req.body[k], 300).trim();
    if (!validUrl(v)) return res.status(400).json({ error: `${k === "repoUrl" ? "Repository" : "Demo"} link must start with http:// or https://` });
    // A verified skill rests on this link, so changing it means checking again
    if (k === "repoUrl" && p.status === "completed" && v !== p.repoUrl) {
      p.repoUrl = v;
      upsertVault(req.user, p, "evidence");
      await req.user.save();
    }
    p[k] = v;
  }
  if (req.body.notes !== undefined) p.notes = str(req.body.notes, 2000);
  await p.save();
  res.json({ project: p });
});

router.patch("/:id/milestones/:index", async (req, res) => {
  const p = await findOwn(req, res);
  if (!p) return;
  const m = p.milestones[Number(req.params.index)];
  if (!m) return res.status(404).json({ error: "Milestone not found" });
  if (p.status === "completed") return res.status(400).json({ error: "This project is already submitted" });
  m.done = Boolean(req.body.done);
  m.doneAt = m.done ? new Date() : undefined;
  await p.save();
  req.user.markActive();
  await req.user.save();
  res.json({ project: p });
});

router.post("/:id/evidence", async (req, res) => {
  const p = await findOwn(req, res);
  if (!p) return;
  if (!p.milestones.some((m) => m.done)) return res.status(400).json({ error: "Complete at least one milestone before saving evidence" });
  p.evidenceSavedAt = new Date();
  await p.save();
  const proof = p.status === "completed" ? await proveProject(req.user, p) : (upsertVault(req.user, p, "evidence"), { verified: false });
  await req.user.save();
  res.json({ project: p, vaultEntries: p.skills.length, ...proof });
});

router.post("/:id/complete", async (req, res) => {
  const p = await findOwn(req, res);
  if (!p) return;
  const left = p.milestones.filter((m) => !m.done).length;
  if (left) return res.status(400).json({ error: `Finish the remaining ${left} milestone${left > 1 ? "s" : ""} first` });
  if (!p.repoUrl) return res.status(400).json({ error: "Add your repository link so recruiters can check your work" });
  p.status = "completed";
  p.completedAt = new Date();
  p.evidenceSavedAt = new Date();
  await p.save();
  const proof = await proveProject(req.user, p);
  req.user.activities.push({ kind: "project", title: `Completed: ${p.title}`, score: 100, detail: { difficulty: p.difficulty } });
  req.user.markActive();
  await req.user.save();
  res.json({ project: p, ...proof });
});

router.post("/:id/add-to-resume", async (req, res) => {
  const p = await findOwn(req, res);
  if (!p) return;
  const resume = req.user.resume || emptyResume(req.user);
  if (resume.projects.some((x) => x.name === p.title)) return res.status(409).json({ error: "This project is already on your resume" });
  const done = p.milestones.filter((m) => m.done);
  resume.projects.unshift({
    name: p.title,
    tech: p.techTags.slice(0, 5).join(", "),
    link: p.repoUrl,
    // Starter bullets; the ATS Rewriter can sharpen them with real numbers
    bullets: [
      `Built ${p.title} using ${p.techTags.slice(0, 3).join(", ")}, delivering ${p.features.length} core features`,
      ...p.features.slice(0, 2).map((f) => `Implemented ${f.charAt(0).toLowerCase() + f.slice(1)}`),
      `Completed ${done.length} milestones including ${done.slice(-1)[0]?.title.replace(/^M\d+\s*-\s*/, "").toLowerCase() || "deployment"}`,
    ],
  });
  for (const s of p.skills) if (!resume.skills.some((x) => x.toLowerCase() === s.toLowerCase())) resume.skills.push(s);
  req.user.resume = resume;
  req.user.markModified("resume");
  await req.user.save();
  res.json({ ok: true });
});

router.delete("/:id", async (req, res) => {
  const p = await findOwn(req, res);
  if (!p) return;
  if (p.status === "completed") return res.status(400).json({ error: "Completed projects stay in your portfolio and Skill Vault" });
  await p.deleteOne();
  req.user.skillVault = (req.user.skillVault || []).filter((e) => String(e.project) !== String(p._id));
  await req.user.save();
  res.json({ ok: true });
});

export default router;
