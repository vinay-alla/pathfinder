// Deterministic ATS scoring. Same resume in = same score out, with or without AI.
//
// Resume shape:
// {
//   personal: { name, email, phone, location, linkedin, github, summary },
//   skills: [String],
//   experience: [{ title, company, start, end, bullets: [String] }],
//   projects: [{ name, tech, link, bullets: [String] }],
//   education: [{ degree, school, start, end, score }],
//   certifications: [String]
// }

export const ROLE_KEYWORDS = {
  "Software Engineer": ["Data Structures", "Algorithms", "Java", "Python", "C++", "OOP", "SQL", "Git", "REST API", "System Design", "Unit Testing", "Linux", "Agile", "Debugging"],
  "Frontend Developer": ["JavaScript", "TypeScript", "React", "HTML", "CSS", "Tailwind", "Redux", "Next.js", "Responsive Design", "REST API", "Git", "Jest", "Webpack", "Accessibility"],
  "Backend Developer": ["Node.js", "Express", "Java", "Spring Boot", "Python", "REST API", "SQL", "PostgreSQL", "MongoDB", "Redis", "Docker", "Microservices", "Authentication", "Git"],
  "Full Stack Developer": ["JavaScript", "TypeScript", "React", "Node.js", "Express", "MongoDB", "SQL", "REST API", "Git", "Docker", "HTML", "CSS", "Authentication", "AWS"],
  "Data Analyst": ["SQL", "Excel", "Python", "Pandas", "Power BI", "Tableau", "Statistics", "Data Visualization", "Data Cleaning", "Dashboards", "A/B Testing", "NumPy"],
  "Data Scientist": ["Python", "Machine Learning", "Pandas", "NumPy", "Scikit-learn", "Statistics", "SQL", "Deep Learning", "TensorFlow", "PyTorch", "Data Visualization", "Feature Engineering"],
  "AI / Machine Learning Engineer": ["Python", "Machine Learning", "Deep Learning", "PyTorch", "TensorFlow", "NLP", "LLM", "RAG", "Computer Vision", "MLOps", "Docker", "FastAPI", "Scikit-learn"],
  "DevOps / Cloud Engineer": ["AWS", "Docker", "Kubernetes", "CI/CD", "Terraform", "Linux", "Jenkins", "GitHub Actions", "Monitoring", "Bash", "Networking", "Azure"],
  "QA / Automation Engineer": ["Selenium", "Test Automation", "Java", "Python", "TestNG", "JUnit", "API Testing", "Postman", "Cypress", "CI/CD", "Test Cases", "Agile"],
  "Mobile App Developer (Android / iOS)": ["Kotlin", "Swift", "Android", "iOS", "Jetpack Compose", "SwiftUI", "REST API", "Firebase", "MVVM", "Git", "Unit Testing", "Play Store"],
  "Flutter / React Native Developer": ["Flutter", "Dart", "React Native", "JavaScript", "TypeScript", "Firebase", "REST API", "State Management", "Redux", "Git", "Android", "iOS"],
  "Data Engineer": ["Python", "SQL", "Spark", "Airflow", "Kafka", "ETL", "Data Warehousing", "AWS", "Snowflake", "dbt", "Data Modeling", "Hadoop"],
  "Generative AI / LLM Engineer": ["Python", "LLM", "RAG", "LangChain", "Prompt Engineering", "Vector Database", "Transformers", "PyTorch", "Fine-tuning", "FastAPI", "Embeddings", "Hugging Face"],
  "Site Reliability Engineer (SRE)": ["Linux", "Kubernetes", "Docker", "Prometheus", "Grafana", "Terraform", "AWS", "Incident Response", "SLOs", "Python", "Bash", "CI/CD"],
  "Product Manager": ["Product Strategy", "Roadmapping", "User Research", "A/B Testing", "SQL", "Analytics", "Agile", "Stakeholder Management", "PRD", "Jira", "Wireframing", "Metrics"],
  "UI / UX Designer": ["Figma", "User Research", "Wireframing", "Prototyping", "Design Systems", "Usability Testing", "Accessibility", "Interaction Design", "Information Architecture", "Adobe XD", "HTML", "CSS"],
  "Cybersecurity Engineer": ["Network Security", "Linux", "Python", "Penetration Testing", "OWASP", "SIEM", "Firewalls", "Cryptography", "Incident Response", "Wireshark", "Vulnerability Assessment", "Burp Suite"],
  "Computer Vision Engineer": ["Python", "OpenCV", "Computer Vision", "Deep Learning", "PyTorch", "TensorFlow", "Image Processing", "Object Detection", "YOLO", "C++", "NumPy", "CUDA"],
  "Cloud Solutions Architect": ["AWS", "Azure", "GCP", "Kubernetes", "Terraform", "Docker", "Microservices", "System Design", "Serverless", "Networking", "IAM", "Cost Optimization"],
  "Security Analyst (SOC)": ["SIEM", "Splunk", "Incident Response", "Threat Detection", "Log Analysis", "Wireshark", "Linux", "Networking", "MITRE ATT&CK", "Firewalls", "Vulnerability Assessment", "Python"],
  "Blockchain Developer": ["Solidity", "Ethereum", "Smart Contracts", "Web3.js", "Hardhat", "JavaScript", "Node.js", "Cryptography", "DeFi", "Rust", "React", "Git"],
  "Game Developer": ["Unity", "C#", "Unreal Engine", "C++", "3D Math", "Game Physics", "Shaders", "Blender", "Animation", "Multiplayer", "OOP", "Git"],
  "Embedded / IoT Engineer": ["Embedded C", "C++", "Microcontrollers", "RTOS", "Arduino", "Raspberry Pi", "I2C", "SPI", "UART", "MQTT", "Linux", "PCB Design"],
  "Database Administrator": ["SQL", "MySQL", "PostgreSQL", "Oracle", "SQL Server", "MongoDB", "Performance Tuning", "Backup and Recovery", "Replication", "Indexing", "Linux", "Bash"],
  "Business Analyst": ["SQL", "Excel", "Power BI", "Tableau", "Requirements Gathering", "Stakeholder Management", "User Stories", "Process Mapping", "Data Analysis", "UAT", "Agile", "Jira"],
  "Technical Support Engineer": ["Troubleshooting", "Linux", "Windows", "Networking", "Active Directory", "Ticketing", "SQL", "Customer Support", "ServiceNow", "Zendesk", "Office 365", "Jira"],
  "Salesforce Developer": ["Salesforce", "Apex", "SOQL", "Lightning Web Components", "Visualforce", "JavaScript", "REST API", "Triggers", "Flows", "Salesforce DX", "CRM", "Git"],
  "SAP Consultant": ["SAP", "SAP S/4HANA", "ABAP", "SAP HANA", "SAP Fiori", "SAP FICO", "SAP MM", "SAP SD", "ERP", "Business Processes", "Requirements Gathering", "Data Migration"],
};

const STRONG_VERBS = [
  "achieved", "architected", "automated", "built", "created", "decreased", "delivered", "deployed", "designed", "developed",
  "drove", "engineered", "established", "implemented", "improved", "increased", "integrated", "launched", "led", "migrated",
  "optimized", "orchestrated", "reduced", "refactored", "resolved", "scaled", "shipped", "spearheaded", "streamlined", "trained",
  "accelerated", "analyzed", "collaborated", "configured", "mentored", "modernized", "boosted", "cut", "enhanced", "generated",
];
const WEAK_STARTS = /^(responsible for|worked on|helped|assisted|involved in|participated in|did|made|handled|tasked with)\b/i;
// A number that says what got better, not only how many there were
const OUTCOME = /\d\s*(%|x\b)|\bfrom\s+[\d.,]+.*\bto\s+[\d.,]+|\b(cut|cutting|reduc\w+|increas\w+|improv\w+|sav(ed|es|ing)|lower\w+|rais\w+|halv\w+|doubl\w+|tripl\w+|decreas\w+|boost\w+|accelerat\w+)\b/i;
const METRIC = /(\d+(\.\d+)?\s*(%|x|k|m|\+|ms|s|hrs?|hours|users|students|requests|records)?)|\b(percent|double[d]?|triple[d]?|half)\b/i;

export function emptyResume(user = {}) {
  return {
    personal: { name: user.name || "", email: user.email || "", phone: "", location: "", linkedin: "", github: "", summary: "" },
    skills: [],
    experience: [],
    projects: [],
    education: [],
    certifications: [],
  };
}

export function allBullets(resume) {
  const out = [];
  (resume.experience || []).forEach((e, i) => (e.bullets || []).forEach((b, j) => out.push({ section: "experience", item: i, index: j, text: b, context: `${e.title} @ ${e.company}` })));
  (resume.projects || []).forEach((p, i) => (p.bullets || []).forEach((b, j) => out.push({ section: "projects", item: i, index: j, text: b, context: p.name })));
  return out.filter((b) => b.text?.trim());
}

export function analyzeBullet(text) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const first = (words[0] || "").toLowerCase().replace(/[^a-z]/g, "");
  const issues = [];
  const hasMetric = METRIC.test(text);
  const strongVerb = STRONG_VERBS.includes(first) || (first.endsWith("ed") && !WEAK_STARTS.test(text));
  if (WEAK_STARTS.test(text)) issues.push("Starts with a weak phrase");
  else if (!strongVerb) issues.push("Doesn't start with an action verb");
  if (!hasMetric) issues.push("No measurable result (numbers, %, scale)");
  if (words.length < 8) issues.push("Too short to show impact");
  if (words.length > 32) issues.push("Too long, keep it to 1-2 lines");
  return { hasMetric, hasOutcome: hasMetric && OUTCOME.test(text), strongVerb, words: words.length, issues, strong: issues.length === 0 };
}

export function resumeText(r) {
  const p = r.personal || {};
  return [
    p.summary,
    (r.skills || []).join(" "),
    ...(r.experience || []).flatMap((e) => [e.title, e.company, ...(e.bullets || [])]),
    ...(r.projects || []).flatMap((x) => [x.name, x.tech, ...(x.bullets || [])]),
    ...(r.education || []).flatMap((e) => [e.degree, e.school]),
    ...(r.certifications || []),
  ]
    .filter(Boolean)
    .join("\n");
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export function containsKeyword(text, kw) {
  // Word-ish boundaries that still work for C++, Node.js, CI/CD
  return new RegExp(`(^|[^a-z0-9])${escape(kw.toLowerCase())}($|[^a-z0-9])`, "i").test(text.toLowerCase());
}

export function gradeFor(score) {
  if (score >= 90) return { letter: "A+", label: "Excellent" };
  if (score >= 80) return { letter: "A", label: "Strong" };
  if (score >= 70) return { letter: "B", label: "Good" };
  if (score >= 60) return { letter: "C", label: "Needs polish" };
  if (score >= 45) return { letter: "D", label: "Weak" };
  return { letter: "E", label: "Likely filtered out" };
}

// Saved scans made by an older version are worked out again at start-up (services/migrate.js)
export const ATS_VERSION = 2;

const LISTED_ONLY = 0.5; // what a keyword is worth when it's in the skills list but never shown in use
const COUNT_ONLY = 0.6; // what a bullet is worth when its number only counts things
const FULL_FIT = 0.5; // share of the role's keywords at which writing counts in full
const ENOUGH_BULLETS = 5;
const clamp01 = (n) => Math.min(1, Math.max(0, n));

/** Everything that shows skills being used, so not the skills list itself */
function evidenceText(r) {
  return resumeText({ ...r, skills: [], education: [] });
}

export function scoreResume(resume, keywords) {
  const text = resumeText(resume);
  const p = resume.personal || {};
  const bullets = allBullets(resume);
  const analyzed = bullets.map((b) => ({ ...b, ...analyzeBullet(b.text) }));

  // 1. Keyword match
  const matched = keywords.filter((k) => containsKeyword(text, k));
  const missing = keywords.filter((k) => !matched.includes(k));
  const evidence = evidenceText(resume);
  const shown = matched.filter((k) => containsKeyword(evidence, k));
  const worth = shown.length + (matched.length - shown.length) * LISTED_ONLY;
  const keywordScore = keywords.length ? Math.round((worth / keywords.length) * 100) : 0;

  // Good writing about a different job is worth less for this one. With none of the role's
  // keywords the writing counts for a quarter; from FULL_FIT upwards it counts in full.
  const coverage = keywords.length ? matched.length / keywords.length : 0;
  const fit = 0.25 + 0.75 * clamp01(coverage / FULL_FIT);
  // One or two good bullets are a start, not a track record
  const depth = clamp01(bullets.length / ENOUGH_BULLETS);

  // 2. Impact (metrics) and 3. action verbs
  const pct = (n) => (bullets.length ? Math.round((n / bullets.length) * 100 * fit * (0.5 + 0.5 * depth)) : 0);
  const impactScore = pct(analyzed.reduce((s, b) => s + (b.hasOutcome ? 1 : b.hasMetric ? COUNT_ONLY : 0), 0));
  // Repeating one verb all the way down reads like a template: after the second use it counts half
  const uses = {};
  const verbScore = pct(
    analyzed.reduce((s, b) => {
      if (!b.strongVerb) return s;
      const verb = b.text.trim().split(/\s+/)[0].toLowerCase();
      uses[verb] = (uses[verb] || 0) + 1;
      return s + (uses[verb] > 2 ? 0.5 : 1);
    }, 0)
  );

  // 4. Completeness
  const checks = [
    ["Email", !!p.email],
    ["Phone number", !!p.phone],
    ["LinkedIn or GitHub link", !!(p.linkedin || p.github)],
    ["Professional summary", (p.summary || "").split(/\s+/).filter(Boolean).length >= 15],
    ["At least 6 skills", (resume.skills || []).length >= 6],
    ["Experience or projects", (resume.experience?.length || 0) + (resume.projects?.length || 0) > 0],
    ["At least 2 projects or roles", (resume.experience?.length || 0) + (resume.projects?.length || 0) >= 2],
    ["Education", (resume.education || []).length > 0],
  ];
  const completenessScore = Math.round((checks.filter(([, ok]) => ok).length / checks.length) * 100);

  // 5. Formatting / length
  const totalWords = text.split(/\s+/).filter(Boolean).length;
  const goodLength = analyzed.filter((b) => b.words >= 8 && b.words <= 32).length;
  const lengthOk = totalWords >= 200 && totalWords <= 900;
  const formattingScore = Math.round((bullets.length ? (goodLength / bullets.length) * 70 : 0) + (lengthOk ? 30 : totalWords > 900 ? 10 : (totalWords / 200) * 30));

  const breakdown = [
    { id: "keywords", label: "Keyword Match", score: keywordScore, weight: 40 },
    { id: "impact", label: "Impact Signals", score: impactScore, weight: 20 },
    { id: "verbs", label: "Action Verbs", score: verbScore, weight: 15 },
    { id: "completeness", label: "Section Completeness", score: completenessScore, weight: 15 },
    { id: "formatting", label: "Formatting & Length", score: formattingScore, weight: 10 },
  ];
  // Points out of 100: each section contributes up to its weight
  for (const b of breakdown) b.points = Math.round((b.score * b.weight) / 100);
  const score = Math.min(100, breakdown.reduce((s, b) => s + b.points, 0));

  return {
    version: ATS_VERSION,
    score,
    grade: gradeFor(score),
    fit: { percent: Math.round(coverage * 100), counts: Math.round(fit * 100) },
    breakdown,
    keywords: { matched, missing, listedOnly: matched.filter((k) => !shown.includes(k)), total: keywords.length },
    checks: checks.map(([label, ok]) => ({ label, ok })),
    bullets: analyzed,
    stats: { totalWords, bulletCount: bullets.length, weakBullets: analyzed.filter((b) => !b.strong).length },
  };
}
