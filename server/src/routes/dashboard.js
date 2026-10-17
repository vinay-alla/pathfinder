import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { computeMetrics } from "../services/metrics.js";

const router = Router();

router.get("/", requireAuth, (req, res) => {
  const u = req.user;
  const acts = u.activities || [];
  const { metrics, employability, stages, roadmapProgress, mcq, coding, interviews, solved } = computeMetrics(u);
  const stagesDone = stages.filter((s) => s.topics.length && s.topics.every((t) => t.done)).length;
  const currentStage = stages.find((s) => !s.topics.every((t) => t.done))?.title || stages.at(-1)?.title || null;

  const streak = computeStreak(u.activeDays || []);
  const badges = [
    { id: "resume", title: "Resume Pioneer", desc: "Achieve an 80+ ATS score", unlocked: metrics.resumeScore >= 80, progress: Math.min(100, (metrics.resumeScore / 80) * 100) },
    { id: "roadmap", title: "Roadmap Explorer", desc: "Generate your first AI roadmap", unlocked: stages.length > 0 },
    { id: "streak", title: "Streak Specialist", desc: "Keep a 7-day learning streak", unlocked: streak >= 7, progress: Math.min(100, (streak / 7) * 100) },
    { id: "coder", title: "Problem Solver", desc: "Solve 5 coding problems", unlocked: solved >= 5, progress: Math.min(100, (solved / 5) * 100) },
    { id: "builder", title: "Project Builder", desc: "Complete a verified portfolio project", unlocked: metrics.portfolioScore >= 40 },
    { id: "interview", title: "Interview Ready", desc: "Score 75+ in a mock interview", unlocked: interviews.some((a) => a.score >= 75) },
  ];

  res.json({
    employability,
    metrics,
    streak,
    week: lastNDays(7).map((d) => ({ day: d, active: u.activeDays.includes(d) })),
    roadmap: { progress: roadmapProgress, stagesDone, totalStages: stages.length, currentStage },
    counts: { assessments: mcq.length, practice: coding.length, solved, interviews: interviews.length },
    badges,
    recent: acts.slice(-8).reverse(),
  });
});

function lastNDays(n) {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (n - 1 - i));
    return d.toISOString().slice(0, 10);
  });
}

function computeStreak(days) {
  const set = new Set(days);
  let streak = 0;
  const d = new Date();
  // A streak still counts if today isn't done yet
  if (!set.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
  while (set.has(d.toISOString().slice(0, 10))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export default router;
