// Company hiring profiles for the readiness check. Packages are typical fresher CTC ranges
// in India (lakhs per annum) and are approximate; cutoffs are common campus criteria.
import { ROLE_KEYWORDS, scoreResume } from "./ats.js";
import { computeMetrics } from "./metrics.js";

const DSA = { High: 150, Medium: 80, Low: 35 }; // problems solved that make the coding rounds comfortable

const PROFILES = [
  ["Google", "Global product", "High", 8.0, 80, [25, 45], ["Data Structures", "Algorithms", "System Design", "C++", "Java", "Python", "Distributed Systems"], ["Online assessment", "3-4 coding interviews", "Googleyness & leadership"]],
  ["Microsoft", "Global product", "High", 7.5, 75, [20, 50], ["Data Structures", "Algorithms", "C#", "C++", "Java", "System Design", "Azure", "OOP"], ["Online coding test", "3 technical interviews", "AA (as appropriate) round"]],
  ["Amazon", "Global product", "High", 7.0, 75, [18, 45], ["Data Structures", "Algorithms", "Java", "System Design", "AWS", "OOP", "Leadership Principles"], ["Online assessment + work simulation", "2-3 technical interviews", "Bar raiser (leadership principles)"]],
  ["Adobe", "Global product", "High", 7.5, 75, [18, 40], ["Data Structures", "Algorithms", "C++", "Java", "JavaScript", "OOP", "Operating Systems"], ["Aptitude + coding test", "2-3 technical interviews", "HR"]],
  ["Salesforce", "Global product", "Medium", 7.0, 70, [18, 35], ["Java", "Data Structures", "Algorithms", "SQL", "REST API", "Cloud", "OOP"], ["Coding test", "2 technical interviews", "Hiring manager"]],
  ["Atlassian", "Global product", "High", 7.5, 80, [30, 55], ["Java", "Data Structures", "Algorithms", "System Design", "REST API", "Microservices", "AWS"], ["Coding test", "Code design interview", "System design", "Values interview"]],
  ["Uber", "Global product", "High", 7.5, 80, [30, 55], ["Data Structures", "Algorithms", "Go", "Java", "System Design", "Distributed Systems", "Microservices"], ["Online assessment", "2 coding rounds", "Design + hiring manager"]],
  ["Flipkart", "Indian product & startups", "High", 7.0, 75, [18, 32], ["Data Structures", "Algorithms", "Java", "System Design", "Machine Coding", "SQL", "Microservices"], ["Online test", "Machine coding round", "Problem solving / DSA", "Hiring manager"]],
  ["Zoho", "Indian product & startups", "Medium", 0, 60, [6, 12], ["C", "C++", "Java", "Data Structures", "SQL", "OOP", "Problem Solving"], ["Written aptitude + C output", "Basic programming", "Advanced programming", "Technical + HR"]],
  ["Swiggy", "Indian product & startups", "High", 7.0, 75, [15, 30], ["Data Structures", "Algorithms", "Java", "Go", "System Design", "Microservices", "SQL"], ["Online test", "DSA interview", "Machine coding / LLD", "Hiring manager"]],
  ["Razorpay", "Indian product & startups", "Medium", 7.0, 75, [15, 30], ["Go", "Java", "Data Structures", "REST API", "SQL", "System Design", "Payments"], ["Coding test", "Machine coding", "System design basics", "Culture fit"]],
  ["PhonePe", "Indian product & startups", "High", 7.0, 75, [18, 35], ["Java", "Data Structures", "Algorithms", "System Design", "Microservices", "SQL"], ["Online test", "2 DSA rounds", "Design + hiring manager"]],
  ["Freshworks", "Indian product & startups", "Medium", 7.0, 70, [10, 20], ["Ruby", "Java", "JavaScript", "React", "Data Structures", "SQL", "REST API"], ["Online test", "Technical interviews", "HR"]],
  ["TCS", "IT services & consulting", "Low", 6.0, 55, [3.4, 9], ["Java", "Python", "C", "SQL", "OOP", "Problem Solving", "Communication"], ["TCS NQT (aptitude + coding)", "Technical interview", "Managerial", "HR"]],
  ["Infosys", "IT services & consulting", "Low", 6.0, 55, [3.6, 9.5], ["Java", "Python", "SQL", "OOP", "Data Structures", "Communication"], ["Online test (aptitude, reasoning, coding)", "Technical + HR interview"]],
  ["Wipro", "IT services & consulting", "Low", 6.0, 55, [3.5, 6.5], ["Java", "Python", "C", "SQL", "OOP", "Communication"], ["Online assessment + essay", "Technical interview", "HR"]],
  ["Accenture", "IT services & consulting", "Low", 6.5, 55, [4.5, 6.5], ["Java", "Python", "SQL", "Cloud", "OOP", "Communication", "Agile"], ["Cognitive + technical assessment", "Coding", "Communication test", "Interview"]],
  ["Cognizant", "IT services & consulting", "Low", 6.0, 55, [4, 6.8], ["Java", "Python", "SQL", "OOP", "Data Structures", "Communication"], ["Aptitude + coding", "Technical interview", "HR"]],
  ["Capgemini", "IT services & consulting", "Low", 6.0, 55, [4, 7.5], ["Java", "Python", "SQL", "OOP", "Cloud", "Communication"], ["Game-based + technical test", "Essay", "Interview"]],
  ["Deloitte", "IT services & consulting", "Medium", 6.5, 60, [6, 8], ["SQL", "Python", "Java", "Cloud", "Data Analysis", "Communication"], ["Online assessment", "Group discussion", "Technical + HR interview"]],
  ["Goldman Sachs", "Banking & fintech", "High", 7.5, 75, [15, 30], ["Data Structures", "Algorithms", "Java", "Python", "SQL", "Probability", "OOP"], ["HackerRank test (coding + quant)", "Coderpad round", "2-3 technical", "Hiring manager"]],
  ["JPMorgan Chase", "Banking & fintech", "Medium", 7.0, 70, [12, 20], ["Java", "Python", "Data Structures", "SQL", "Spring Boot", "OOP"], ["Code for Good / online test", "Technical interview", "HR"]],
].map(([name, group, dsa, cgpa, minAts, pkg, keywords, rounds]) => ({ name, group, dsa, cgpa, minAts, package: { min: pkg[0], max: pkg[1] }, keywords, rounds }));

const GENERIC = { group: "Other company", dsa: "Medium", cgpa: 6.5, minAts: 65, package: null, keywords: [], rounds: ["Online test", "Technical interview", "HR"] };

export const COMPANY_NAMES = PROFILES.map((p) => p.name);
export const companyProfile = (name) => PROFILES.find((p) => p.name.toLowerCase() === String(name || "").toLowerCase()) || { ...GENERIC, name: String(name || "Your dream company").slice(0, 80) };

/** First education score as a 10-point CGPA ("8.4", "8.4 CGPA", "84%"). */
export function parseCgpa(resume) {
  const raw = String(resume?.education?.[0]?.score || "");
  const n = parseFloat(raw.replace(/[^\d.]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return null;
  if (raw.includes("%") || n > 10) return Math.round((n / 9.5) * 10) / 10; // common %→CGPA conversion
  return n;
}

const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));

export function companyReadiness(user, companyName) {
  const company = companyProfile(companyName);
  const role = user.targetRole || "Software Engineer";
  const roleKw = ROLE_KEYWORDS[role] || ROLE_KEYWORDS["Software Engineer"];
  const keywords = [...new Set([...company.keywords, ...roleKw])].slice(0, 18);
  const ats = scoreResume(user.resume || {}, keywords);
  const { metrics } = computeMetrics(user);
  const dsaSolved = Object.values(user.dsa || {}).filter((d) => d?.status === "solved").length;
  const dsaTarget = DSA[company.dsa];
  const cgpa = parseCgpa(user.resume);

  const parts = [
    { id: "resume", label: "Resume match", weight: 30, score: ats.score, detail: `ATS ${ats.score}/100 on ${company.name}'s keywords (minimum ${company.minAts})` },
    { id: "coding", label: "DSA & coding", weight: 30, score: clamp((Math.min(1, dsaSolved / dsaTarget) * 100) * 0.7 + metrics.codingScore * 0.3), detail: `${dsaSolved} of ${dsaTarget} DSA problems solved; coding score ${metrics.codingScore}` },
    { id: "interview", label: "Interview & communication", weight: 15, score: clamp((metrics.interviewReadiness + metrics.communicationScore) / 2), detail: `Mock interview ${metrics.interviewReadiness}, communication ${metrics.communicationScore}` },
    { id: "projects", label: "Projects", weight: 15, score: metrics.portfolioScore, detail: `Portfolio score ${metrics.portfolioScore}` },
    { id: "academics", label: "Academics", weight: 10, score: cgpa === null ? 50 : clamp(company.cgpa ? (cgpa / company.cgpa) * 100 : 100), detail: cgpa === null ? "Add your CGPA in the resume's education section" : `CGPA ${cgpa}${company.cgpa ? ` (cutoff ${company.cgpa})` : " (no cutoff)"}` },
  ].map((p) => ({ ...p, points: Math.round((p.score * p.weight) / 100) }));
  const score = parts.reduce((s, p) => s + p.points, 0);

  // Hard filters companies apply before anyone reads the resume
  const gates = [
    { label: `Resume ATS score ≥ ${company.minAts}`, ok: ats.score >= company.minAts },
    ...(company.cgpa ? [{ label: `CGPA ≥ ${company.cgpa}`, ok: cgpa !== null && cgpa >= company.cgpa, unknown: cgpa === null }] : []),
  ];

  const fixes = [];
  if (ats.keywords.missing.length) fixes.push(`Add these keywords where they're true for you: ${ats.keywords.missing.slice(0, 6).join(", ")}.`);
  if (ats.score < company.minAts) fixes.push(`Raise your resume score to ${company.minAts}+ for ${company.name}: add numbers to bullets and start each with an action verb.`);
  if (dsaSolved < dsaTarget) fixes.push(`Solve ${dsaTarget - dsaSolved} more DSA problems (${company.dsa.toLowerCase()} bar for ${company.name}); focus on ${company.dsa === "High" ? "graphs, DP and trees" : "arrays, strings and hashing"}.`);
  if (metrics.interviewReadiness < 70) fixes.push("Take two more mock interviews and aim for 70+.");
  if (metrics.portfolioScore < 60) fixes.push("Complete one project end-to-end with a GitHub link and live demo.");
  if (cgpa === null) fixes.push("Add your CGPA so cutoffs can be checked.");
  else if (company.cgpa && cgpa < company.cgpa) fixes.push(`Your CGPA is below ${company.name}'s usual ${company.cgpa} cutoff; target off-campus referrals and skill-based hiring.`);

  const gatesOk = gates.every((g) => g.ok);
  const verdict = score >= 80 && gatesOk ? "Ready to apply" : score >= 60 ? "Almost there" : "Not ready yet";
  const pkg = company.package;
  const expected = user.expectedPackage;
  const packageNote =
    pkg && expected?.min
      ? expected.min > pkg.max
        ? `Your expected ₹${expected.min}–${expected.max} LPA is above ${company.name}'s typical fresher range.`
        : expected.max < pkg.min
          ? `${company.name} typically pays more than your expected range.`
          : `Your expected package fits ${company.name}'s typical range.`
      : "";

  return { company: { ...company, keywords }, role, score, verdict, gates, parts, fixes: fixes.slice(0, 6), missingKeywords: ats.keywords.missing, dsaSolved, dsaTarget, cgpa, packageNote };
}
