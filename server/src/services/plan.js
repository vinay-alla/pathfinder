// Today's plan: a short list sized to the time the student said they have, aimed at whatever is
// holding them back most. Pure functions, so the rules are easy to test.
import { addDays, dayOf, daysBetween, weekdayOf } from "./day.js";
import { computeMetrics } from "./metrics.js";

const DEFAULT_MINUTES = 60;
const MAX_TASKS = 5;

const PRACTICE = [
  { kind: "coding", metric: "codingScore", minutes: 25, title: "Solve one coding problem", to: "/app/practice", label: "coding" },
  { kind: "mcq", metric: "assessmentScore", minutes: 10, title: "Take a 10-question topic quiz", to: "/app/practice?tab=quiz", label: "quiz" },
  { kind: "interview", metric: "interviewReadiness", minutes: 20, title: "Do a short mock interview", to: "/app/interview", label: "interview" },
  { kind: "speech", metric: "communicationScore", minutes: 10, title: "Record a 2-minute speech", to: "/app/communication", label: "speaking" },
];

/** Minutes the student planned to study on this day (0 = a day off). */
export function studyMinutes(user, day) {
  const w = user.studyWindow;
  if (!w?.start || !w?.end) return Math.round((user.studyHours || 1) * 60) || DEFAULT_MINUTES;
  if (w.days?.length && !w.days.includes(weekdayOf(day))) return 0;
  const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
  const span = toMin(w.end) - toMin(w.start);
  return span > 0 ? span : span + 1440; // a window that runs past midnight
}

export function nextTopic(user) {
  for (const [stage, s] of (user.roadmap?.stages || []).entries())
    for (const [topic, t] of s.topics.entries()) if (!t.done) return { stage, topic, title: t.title, stageTitle: s.title };
  return null;
}

const lastDone = (user, kind) => {
  const a = (user.activities || []).findLast((x) => x.kind === kind && x.createdAt);
  return a ? dayOf(a.createdAt) : null;
};

/** @param milestone the next unfinished milestone of a project in progress: { id, project, title } */
export function buildPlan(user, { day = dayOf(), milestone = null } = {}) {
  const budget = studyMinutes(user, day);
  const { metrics } = computeMetrics(user);
  const queue = [];

  if (!user.skillGap) queue.push({ kind: "skillgap", title: "Find your skill gaps", why: "Everything else is planned around this.", minutes: 10, to: "/app/skill-gap" });
  if (!user.roadmap?.stages?.length) queue.push({ kind: "roadmap", title: "Generate your roadmap", why: "It breaks your target role into steps.", minutes: 5, to: "/app/roadmap" });

  const t = nextTopic(user);
  if (t) queue.push({ kind: "lesson", ref: t.title, title: `Lesson: ${t.title}`, why: `Next up in ${t.stageTitle}.`, minutes: 30, to: `/app/learn/${t.stage}/${t.topic}` });

  // Weakest area first; between equals, whatever was left longest
  const practice = PRACTICE.map((p) => ({ ...p, score: metrics[p.metric], last: lastDone(user, p.kind) })).sort(
    (a, b) => a.score - b.score || (a.last || "").localeCompare(b.last || "")
  );
  const because = (p) => (!p.last ? "You haven't tried this yet." : `Your ${p.label} score is ${p.score}, one of your lowest.`);
  for (const p of practice.slice(0, 2)) queue.push({ kind: p.kind, title: p.title, why: because(p), minutes: p.minutes, to: p.to });

  const ats = user.resumeAts?.score ?? 0;
  const scanned = lastDone(user, "resume");
  if (ats < 75 && (!scanned || daysBetween(scanned, day) >= 3))
    queue.push({ kind: "resume", title: ats ? "Improve and re-scan your resume" : "Scan your resume", why: ats ? `It scores ${ats}; aim for 75.` : "Recruiters look at this first.", minutes: 15, to: "/app/resume" });
  if (milestone) queue.push({ kind: "milestone", ref: milestone.id, title: `Project: ${milestone.title}`, why: `Next milestone of ${milestone.project}.`, minutes: 40, to: "/app/projects" });
  const words = { kind: "vocab", title: "Learn today's words", why: "A quick win that keeps your streak going.", minutes: 5, to: "/app/communication?tab=vocab" };
  queue.push(words);

  // A day off still gets one five-minute task
  if (!budget) return { day, restDay: true, budget, tasks: [{ id: `${day}-0`, ...words }] };
  const tasks = [];
  let used = 0;
  for (const task of queue) {
    if (tasks.length >= MAX_TASKS) break;
    if (tasks.length && used + task.minutes > budget) continue;
    tasks.push(task);
    used += task.minutes;
  }
  return { day, restDay: false, budget, tasks: tasks.map((x, i) => ({ id: `${day}-${i}`, ...x })) };
}

/** Ticks come from what the student actually did today, never from a checkbox. */
export function withProgress(plan, user, { milestonesDone = [] } = {}) {
  const today = new Set((user.activities || []).filter((a) => a.createdAt && dayOf(a.createdAt) === plan.day).map((a) => a.kind));
  const topics = (user.roadmap?.stages || []).flatMap((s) => s.topics);
  const isDone = (t) => {
    if (t.kind === "lesson") return topics.some((x) => x.title === t.ref && x.done);
    if (t.kind === "milestone") return milestonesDone.includes(t.ref);
    if (t.kind === "speech") return today.has("speech") || today.has("gd");
    if (t.kind === "vocab") return today.has("vocab") || user.vocabDaily?.date === plan.day;
    return today.has(t.kind);
  };
  const tasks = plan.tasks.map((t) => ({ ...t, done: isDone(t) }));
  return { ...plan, tasks, done: tasks.filter((t) => t.done).length, minutes: tasks.reduce((s, t) => s + t.minutes, 0) };
}

/** Is the student on course for the date they want to be ready by? */
export function pace(user, day = dayOf()) {
  if (!user.targetDate) return null;
  const daysLeft = daysBetween(day, user.targetDate);
  const topics = (user.roadmap?.stages || []).flatMap((s) => s.topics);
  const left = topics.filter((t) => !t.done).length;
  const base = { targetDate: user.targetDate, daysLeft, left };
  if (daysLeft < 0) return { ...base, status: "passed" };
  if (!topics.length) return { ...base, status: "no-roadmap" };
  if (!left) return { ...base, status: "done" };
  const needed = Math.ceil(left / Math.max(1, daysLeft / 7)); // topics a week from now on
  const since = addDays(day, -14);
  const recent = topics.filter((t) => t.done && t.completedAt && dayOf(t.completedAt) > since).length / 2; // a week, lately
  return { ...base, needed, recent, status: recent >= needed ? "on-track" : "behind" };
}
