// The Placement Journey: eight milestones from "where am I?" to "placed", each computed
// from the student's real progress (dashboard metrics + recruiter updates).
// progress is 0..1 for the milestone itself; done means it's complete.

const clamp01 = (n) => Math.max(0, Math.min(1, n));

export function buildJourney(d, opportunities = []) {
  const m = d.metrics;
  const statuses = new Set(opportunities.map((o) => o.status));
  const steps = [
    {
      key: "gaps",
      title: "Find your gaps",
      to: "/app/skill-gap",
      progress: d.counts.skillGaps || m.skillReadiness > 0 ? 1 : 0,
      hint: "Run a skill-gap analysis for your target role.",
    },
    {
      key: "roadmap",
      title: "Get a roadmap",
      to: "/app/roadmap",
      progress: d.roadmap.totalStages > 0 ? 1 : 0,
      hint: "Generate a personalised plan from your gaps.",
    },
    {
      key: "learn",
      title: "Learn the stack",
      to: "/app/learn",
      progress: clamp01(m.roadmapProgress / 50),
      hint: "Complete lessons until you're halfway through your roadmap.",
    },
    {
      key: "practice",
      title: "Practise daily",
      to: "/app/practice",
      progress: clamp01((d.counts.practice + d.counts.assessments) / 5),
      hint: "Solve coding problems and take MCQ tests (5 sessions).",
    },
    {
      key: "build",
      title: "Ship a project",
      to: "/app/projects",
      progress: clamp01(m.portfolioScore / 40),
      hint: "Finish a portfolio project to verify your skills.",
    },
    {
      key: "resume",
      title: "Polish your resume",
      to: "/app/resume",
      progress: clamp01(m.resumeScore / 75),
      hint: "Reach an ATS score of 75 or more.",
    },
    {
      key: "speak",
      title: "Interview-ready",
      to: "/app/interview",
      progress: clamp01(Math.max(m.interviewReadiness, m.communicationScore) / 60),
      hint: "Score 60+ in mock interviews or the Communication Lab.",
    },
    {
      key: "placed",
      title: "Get placed",
      to: "/app",
      progress: statuses.has("hired") ? 1 : statuses.has("interview") ? 0.66 : statuses.has("shortlisted") ? 0.33 : 0,
      hint: "Stay visible to recruiters; shortlists and interviews show up here.",
    },
  ].map((s) => ({ ...s, done: s.progress >= 1 }));

  // "You are here": the first milestone that isn't finished
  const currentIndex = steps.findIndex((s) => !s.done);
  const current = currentIndex === -1 ? steps.length - 1 : currentIndex;
  const completed = steps.filter((s) => s.done).length;
  // How far along the drawn path to fill: finished steps plus partial credit on the current one
  const fill = currentIndex === -1 ? 1 : (current + steps[current].progress) / (steps.length - 1);
  return { steps, current, completed, fill: clamp01(fill), finished: currentIndex === -1 };
}

// A static, mid-journey example for the landing page
export const DEMO_JOURNEY = (() => {
  const titles = ["Find your gaps", "Get a roadmap", "Learn the stack", "Practise daily", "Ship a project", "Polish your resume", "Interview-ready", "Get placed"];
  const steps = titles.map((title, i) => ({ key: String(i), title, to: "/start", progress: i < 4 ? 1 : i === 4 ? 0.5 : 0, done: i < 4 }));
  return { steps, current: 4, completed: 4, fill: (4 + 0.5) / 7, finished: false };
})();
