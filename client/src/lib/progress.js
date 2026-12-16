// Labels and formatting shared by the college portal, mentor portal and the student's Mentors & College page
export const TARGET_LABEL = { general: "General", resume: "Resume", project: "Project", speech: "Speaking" };

export const METRIC_LABELS = [
  ["resumeScore", "ATS Resume"],
  ["communicationScore", "Communication"],
  ["codingScore", "Coding"],
  ["assessmentScore", "Assessments"],
  ["interviewReadiness", "Mock Interviews"],
  ["portfolioScore", "Portfolio"],
  ["skillReadiness", "Skill Readiness"],
  ["roadmapProgress", "Roadmap"],
];

export const fmtDay = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");
