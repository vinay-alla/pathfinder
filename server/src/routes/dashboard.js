import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { addDays, dayOf } from "../services/day.js";
import { computeMetrics } from "../services/metrics.js";

const router = Router();

router.get("/", requireAuth, async (req, res) => {
  const u = req.user;
  const acts = u.activities || [];
  const { metrics, employability, stages, roadmapProgress, mcq, coding, interviews, solved } = computeMetrics(u);
  const stagesDone = stages.filter((s) => s.topics.length && s.topics.every((t) => t.done)).length;
  const currentStage = stages.find((s) => !s.topics.every((t) => t.done))?.title || stages.at(-1)?.title || null;

  // One point a day for the progress chart; the latest value of the day wins
  const today = dayOf();
  const last = u.snapshots?.at(-1);
  if (u.role === "student" && (last?.day !== today || last.score !== employability)) {
    if (last?.day === today) last.score = employability;
    else u.snapshots.push({ day: today, score: employability });
    if (u.snapshots.length > 730) u.snapshots.shift();
    await u.save();
  }

  const streak = computeStreak(u.activeDays || []);
  const badges = [
    { id: "resume", title: "Resume Pioneer", desc: "Achieve an 80+ ATS score", unlocked: metrics.resumeScore >= 80, progress: Math.min(100, (metrics.resumeScore / 80) * 100) },
    { id: "roadmap", title: "Roadmap Explorer", desc: "Generate your first AI roadmap", unlocked: stages.length > 0 },
    { id: "streak", title: "Streak Specialist", desc: "Keep a 7-day learning streak", unlocked: streak >= 7, progress: Math.min(100, (streak / 7) * 100) },
    { id: "coder", title: "Problem Solver", desc: "Solve 5 coding problems", unlocked: solved >= 5, progress: Math.min(100, (solved / 5) * 100) },
    { id: "builder", title: "Project Builder", desc: "Finish a project with a checked GitHub repository", unlocked: metrics.portfolioScore >= 40 },
    { id: "interview", title: "Interview Ready", desc: "Score 75+ in a mock interview", unlocked: interviews.some((a) => a.score >= 75) },
  ];

  res.json({
    employability,
    metrics,
    streak,
    week: lastNDays(7).map((d) => ({ day: d, active: u.activeDays.includes(d) })),
    roadmap: { progress: roadmapProgress, stagesDone, totalStages: stages.length, currentStage },
    counts: { skillGaps: u.skillGap ? 1 : 0, assessments: mcq.length, practice: coding.length, solved, interviews: interviews.length },
    badges,
    recent: acts.slice(-8).reverse(),
  });
});

const lastNDays = (n) => Array.from({ length: n }, (_, i) => addDays(dayOf(), i - n + 1));

export function computeStreak(days, today = dayOf()) {
  const set = new Set(days);
  let streak = 0;
  // A streak still counts if today isn't done yet
  for (let d = set.has(today) ? today : addDays(today, -1); set.has(d); d = addDays(d, -1)) streak++;
  return streak;
}

export default router;
