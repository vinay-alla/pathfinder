import { ROLE_KEYWORDS, containsKeyword } from "./ats.js";

// Reads plain resume text (from a pasted resume or an uploaded PDF) into the builder's shape.
// Rule-based, so it works without AI; the AI prompt uses this as its fallback.

const SECTIONS = [
  ["summary", /^(summary|profile|professional summary|about me|objective|career objective)$/],
  ["skills", /^(skills|technical skills|key skills|core skills|skills and tools|tech stack|technologies)$/],
  ["experience", /^(experience|work experience|professional experience|employment|internships?|work history)$/],
  ["projects", /^(projects|academic projects|personal projects|key projects)$/],
  ["education", /^(education|academics|academic background|qualifications)$/],
  ["certifications", /^(certifications?|certificates|courses|licenses)$/],
];
const ALL_KEYWORDS = [...new Set(Object.values(ROLE_KEYWORDS).flat())];
const BULLET = /^\s*[•●▪◦‣\-*–·]\s*/;
const DATES = /((jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*)?(19|20)\d{2}\s*(-|–|—|to)\s*((jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*)?((19|20)\d{2}|present|current|now)|((jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)[a-z]*\.?\s*)?(19|20)\d{2}/i;

const heading = (line) => {
  const t = line.toLowerCase().replace(/[:|]/g, "").trim();
  return t.length < 40 ? SECTIONS.find(([, re]) => re.test(t))?.[0] : undefined;
};
const splitDates = (line) => {
  const m = line.match(DATES);
  if (!m) return { text: line.trim(), start: "", end: "" };
  const [start, end = ""] = m[0].split(/\s*(?:-|–|—|\bto\b)\s*/i);
  return { text: line.replace(m[0], "").replace(/[|,\-–—()\s]+$/, "").replace(/^[|,\-–—\s]+/, "").trim(), start: start.trim(), end: end.trim() };
};

/** Groups lines into entries: a non-bullet line starts a new entry, bullets attach to it. */
function entries(lines) {
  const out = [];
  for (const line of lines) {
    if (BULLET.test(line) || (out.length && /^[a-z]/.test(line))) {
      if (!out.length) out.push({ head: [], bullets: [] });
      const last = out.at(-1);
      if (BULLET.test(line)) last.bullets.push(line.replace(BULLET, "").trim());
      else if (last.bullets.length) last.bullets[last.bullets.length - 1] += ` ${line.trim()}`;
      else last.head.push(line.trim());
    } else if (out.length && !out.at(-1).bullets.length && out.at(-1).head.length < 2) out.at(-1).head.push(line.trim());
    else out.push({ head: [line.trim()], bullets: [] });
  }
  return out;
}

export function parseResumeText(raw = "") {
  const text = String(raw).replace(/\r/g, "").slice(0, 30000);
  const lines = text.split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const find = (re) => text.match(re)?.[0] || "";

  const parts = { top: [] };
  let current = "top";
  for (const line of lines) {
    const h = heading(line);
    if (h) current = h;
    else (parts[current] ||= []).push(line);
  }

  const contactLine = /@|\+?\d[\d\s-]{8,}|linkedin|github|https?:/i;
  const name = (parts.top.find((l) => !contactLine.test(l) && /^[a-zA-Z.\s'-]{3,60}$/.test(l)) || "").trim();
  const personal = {
    name,
    email: find(/[\w.+-]+@[\w-]+\.[\w.-]+/),
    phone: find(/(\+\d{1,3}[\s-]?)?\d{5}[\s-]?\d{5}|\+?\d[\d\s-]{9,14}\d/).trim(),
    location: "",
    linkedin: find(/(https?:\/\/)?(www\.)?linkedin\.com\/in\/[\w-]+\/?/i),
    github: find(/(https?:\/\/)?(www\.)?github\.com\/[\w-]+\/?/i),
    summary: (parts.summary || []).join(" ").slice(0, 1200),
  };

  const listed = (parts.skills || [])
    .flatMap((l) => l.replace(/^[^:]{1,30}:\s*/, "").split(/[,|•·;]/))
    .map((s) => s.replace(BULLET, "").trim())
    .filter((s) => s && s.length <= 40);
  const spotted = ALL_KEYWORDS.filter((k) => containsKeyword(text, k));
  const skills = [];
  for (const s of [...listed, ...spotted]) if (!skills.some((x) => x.toLowerCase() === s.toLowerCase())) skills.push(s);

  const experience = entries(parts.experience || []).map(({ head, bullets }) => {
    const d = splitDates(head.join(" | "));
    const [title = "", company = ""] = d.text.split(/\s+(?:at|@)\s+|\s*[|,–—]\s*/).filter(Boolean);
    return { title, company, start: d.start, end: d.end, bullets: bullets.slice(0, 8) };
  });
  const projects = entries(parts.projects || []).map(({ head, bullets }) => {
    const first = splitDates(head.join(" | ")).text;
    const [nameAndTech, link = ""] = [first.replace(/(https?:\/\/\S+)/, "").trim(), first.match(/https?:\/\/\S+/)?.[0]];
    const [pname, ...tech] = nameAndTech.split(/\s*[|–—:]\s*|\s+-\s+/);
    return { name: pname || "", tech: tech.join(", "), link, bullets: bullets.slice(0, 8) };
  });
  const education = entries(parts.education || []).map(({ head, bullets }) => {
    const all = [...head, ...bullets].join(" | ");
    const d = splitDates(all);
    const score = all.match(/(cgpa|gpa|percentage|score)?\s*:?\s*\d{1,2}(\.\d{1,2})?\s*(\/\s*10|%|cgpa)/i)?.[0]?.trim() || "";
    const bits = d.text.replace(score, "").split(/\s*[|,–—]\s*/).filter(Boolean);
    const degree = bits.find((b) => /b\.?tech|b\.?e\b|bachelor|master|m\.?tech|b\.?sc|m\.?sc|mca|bca|diploma|class|xii|x\b|degree|ph\.?d/i.test(b)) || bits[0] || "";
    const school = bits.find((b) => b !== degree) || "";
    return { degree, school, start: d.start, end: d.end, score };
  });
  const certifications = (parts.certifications || []).map((l) => l.replace(BULLET, "").trim()).filter(Boolean);

  return {
    personal,
    skills: skills.slice(0, 60),
    experience: experience.filter((e) => e.title || e.bullets.length).slice(0, 10),
    projects: projects.filter((p) => p.name).slice(0, 10),
    education: education.filter((e) => e.degree || e.school).slice(0, 5),
    certifications: certifications.slice(0, 20),
  };
}
