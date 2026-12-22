import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Award, BookOpen, Bot, Briefcase, CalendarClock, ClipboardCheck, Code2, FileText, Flame, FolderGit2, Map, MessagesSquare, Target, Trophy } from "lucide-react";
import { api } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import { ErrorNote, ProgressBar } from "../../components/ui.jsx";
import { Caps, Topo } from "../../components/editorial.jsx";
import { STATUS_STYLE, fmtWhen } from "../../lib/notifications.js";
import { buildJourney } from "../../lib/journey.js";
import JourneyPath from "../../components/JourneyPath.jsx";
import Spinner from "../../components/Spinner.jsx";
import TodayPlan from "../../components/TodayPlan.jsx";
import MarketPulse from "../../components/MarketPulse.jsx";
import { useDemand } from "../../lib/demand.js";
import WelcomeGuide from "../../components/WelcomeGuide.jsx";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default function Home() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [learn, setLearn] = useState(null);
  const [opps, setOpps] = useState([]);
  const demand = useDemand(user.targetRole);

  useEffect(() => {
    api("/dashboard").then(setD).catch((e) => setError(e.message));
    api("/learn").then(setLearn).catch(() => {});
    api("/account/notifications").then((r) => setOpps(r.items)).catch(() => {});
  }, []);

  if (error) return <ErrorNote error={error} />;
  if (!d) return <div className="grid h-64 place-items-center"><Spinner /></div>;

  const metrics = [
    { label: "Skill Readiness", value: d.metrics.skillReadiness, icon: Target, },
    { label: "Coding Score", value: d.metrics.codingScore, icon: Code2, },
    { label: "Assessment Score", value: d.metrics.assessmentScore, icon: ClipboardCheck, },
    { label: "Interview Readiness", value: d.metrics.interviewReadiness, icon: Bot, },
    { label: "Resume Score", value: d.metrics.resumeScore, icon: FileText, },
    { label: "Communication", value: d.metrics.communicationScore, icon: MessagesSquare, },
    { label: "Portfolio", value: d.metrics.portfolioScore, icon: FolderGit2, },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="theme-fixed relative flex flex-wrap items-end justify-between gap-6 overflow-hidden rounded-3xl bg-navy-900 p-7 text-white md:p-9">
        <Topo className="pointer-events-none absolute inset-0 h-full w-full opacity-25" tone="dark" animate={false} glow={false} />
        <div className="relative">
          <h1 className="text-3xl font-extrabold md:text-4xl">
            {greeting()}, {user.name.split(" ")[0]}
          </h1>
          <p className="mt-2 text-ink-100">{user.targetRole ? `On the way to ${user.targetRole}` : "Pick a target role to plan your route"}</p>
        </div>
        <div className="relative text-right">
          <div className="font-display text-6xl leading-none font-extrabold text-aqua-300 tabular-nums">{d.employability}</div>
          <div className="mt-1 text-sm text-ink-100">Employability index, out of 100</div>
        </div>
      </div>

      <WelcomeGuide user={user} />
      <TodayPlan />

      {/* Placement journey: where the student is and what to do next */}
      <JourneyCard journey={buildJourney(d, opps)} />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Streak */}
        <div className="card">
          <div className="flex items-center justify-between">
            <span className="label">Learning streak</span>
            <span className="grid size-8 place-items-center rounded-lg bg-aqua-100 text-aqua-700">
              <Flame className="size-4" />
            </span>
          </div>
          <div className="mt-1 text-4xl font-extrabold text-ink-900">
            {d.streak} <span className="text-xl">Days</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Do one thing each day to keep it going.</p>
          <div className="mt-4 flex justify-between">
            {d.week.map((w) => (
              <div key={w.day} className="text-center">
                <div className={`grid size-8 place-items-center rounded-full text-[10px] font-bold ${w.active ? "bg-aqua-500 text-onblaze" : "bg-slate-100 text-slate-500"}`}>
                  {new Date(w.day + "T00:00").toLocaleDateString("en", { weekday: "narrow" })}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Roadmap */}
        <div className="card lg:col-span-2">
          <div className="flex items-start justify-between">
            <div>
              <span className="label text-ink-600!">Active career roadmap</span>
              <h2 className="text-lg font-bold text-ink-900">{user.targetRole ? `${user.targetRole} Track` : "No roadmap yet"}</h2>
            </div>
            <Link to="/app/roadmap" className="btn-ghost py-1.5 text-xs">
              {d.roadmap.totalStages ? "View roadmap" : "Generate"} <ArrowRight className="size-3.5" />
            </Link>
          </div>
          {d.roadmap.totalStages ? (
            <>
              <div className="mt-5 flex justify-between text-xs">
                <span className="text-slate-500">
                  Active: <b className="text-ink-900">{d.roadmap.currentStage}</b>
                </span>
                <span className="font-semibold text-ink-600">{d.roadmap.progress}% overall</span>
              </div>
              <div className="mt-2">
                <ProgressBar value={d.roadmap.progress} />
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Completed: {d.roadmap.stagesDone} / {d.roadmap.totalStages} stages
              </p>
            </>
          ) : (
            <p className="mt-4 text-sm text-slate-500">Generate an AI roadmap tailored to your role, level and study time.</p>
          )}
        </div>
      </div>

      <MarketPulse
        demand={demand}
        role={user.targetRole}
        limit={6}
        action={
          <Link to="/app/skill-gap" className="btn-ghost py-1.5 text-xs">
            Compare with my skills <ArrowRight className="size-3.5" />
          </Link>
        }
      />

      {/* Metrics */}
      <div>
        <h3 className="label mb-3 text-ink-600!">Live employability metrics</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map(({ label, value, icon: Icon }) => (
            <div key={label} className="card">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500">{label}</span>
                <span className="grid size-8 place-items-center rounded-lg bg-ink-100 text-ink-700">
                  <Icon className="size-4" />
                </span>
              </div>
              <div className="mt-3 text-2xl font-extrabold text-ink-900">{value}%</div>
              <div className="mt-2">
                <ProgressBar value={value} color="bg-aqua-500" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Recruiter opportunities: upcoming interviews first */}
      {opps.length > 0 && (
        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-[11px] font-semibold text-ink-600">
              <Briefcase className="size-4" /> Your opportunities
            </h3>
            <span className="text-xs text-slate-500">{opps.length} recruiter update{opps.length > 1 ? "s" : ""}</span>
          </div>
          <ul className="grid gap-3 md:grid-cols-2">
            {[...opps]
              .sort((a, b) => (b.status === "interview") - (a.status === "interview"))
              .slice(0, 4)
              .map((o) => (
                <li key={o.id} className="flex items-start gap-3 rounded-2xl border border-ink-950/10 bg-white/50 p-4">
                  <span className={`chip shrink-0 ${STATUS_STYLE[o.status].chip}`}>{STATUS_STYLE[o.status].label}</span>
                  <div className="min-w-0 text-sm">
                    <p className="font-semibold text-ink-950">
                      {o.recruiter}
                      {o.company && <span className="font-normal text-slate-500"> · {o.company}</span>}
                    </p>
                    {o.interviewAt ? (
                      <p className="mt-1 flex items-center gap-1 text-xs font-medium text-aqua-800">
                        <CalendarClock className="size-3.5" /> {fmtWhen(o.interviewAt)} · {o.interviewMode}
                      </p>
                    ) : (
                      <p className="mt-1 text-xs text-slate-500">{o.message.charAt(0).toUpperCase() + o.message.slice(1)}.</p>
                    )}
                  </div>
                </li>
              ))}
          </ul>
        </div>
      )}

      {/* Synced learning modules */}
      {learn?.modules.length > 0 && (
        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-[11px] font-semibold text-ink-600">
              <BookOpen className="size-4" /> Synced learning modules
            </h3>
            <Link to="/app/learn" className="text-xs font-semibold text-ink-600 hover:underline">
              View all modules →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {learn.modules.slice(0, 4).map((m) => {
              const next = m.lessons.find((l) => !l.done) || m.lessons[0];
              return (
                <div key={m.index} className="flex flex-col rounded-xl border border-ink-950/10 p-4">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="chip bg-slate-100 text-slate-600">{m.level}</span>
                    <span className="text-slate-500">{m.weeks === 1 ? "~1 week" : `~${m.weeks} weeks`}</span>
                  </div>
                  <div className="mt-2 line-clamp-2 text-sm font-semibold text-ink-900">{m.title}</div>
                  <div className="mt-auto pt-3">
                    <div className="mb-1 flex justify-between text-xs text-slate-500">
                      <span>Progress</span>
                      <span className="font-semibold text-ink-600">{m.progress}%</span>
                    </div>
                    <ProgressBar value={m.progress} />
                    <Link to={`/app/learn/${m.index}/${next.index}`} className="btn-ghost mt-3 w-full py-2 text-xs">
                      {m.status === "completed" ? "Review" : m.status === "not_started" ? "Start" : "Continue"} <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Badges */}
      <div className="card">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-amber-100 text-amber-600">
              <Trophy className="size-5" />
            </span>
            <div>
              <h3 className="font-bold text-ink-900">Achievements & Badges</h3>
              <p className="text-xs text-slate-500">Earn career milestone badges as you progress</p>
            </div>
          </div>
          <span className="chip bg-amber-50 text-amber-700">
            {d.badges.filter((b) => b.unlocked).length} of {d.badges.length} unlocked
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {d.badges.map((b) => (
            <div key={b.id} className={`rounded-xl border p-4 ${b.unlocked ? "border-aqua-500 bg-ink-50/50" : "border-ink-950/10"}`}>
              <div className="flex items-center justify-between">
                <Award className={`size-7 ${b.unlocked ? "text-ink-600" : "text-slate-300"}`} />
                <span className={`chip ${b.unlocked ? "bg-ink-600 text-white" : "bg-slate-100 text-slate-500"}`}>
                  {b.unlocked ? "UNLOCKED" : "IN PROGRESS"}
                </span>
              </div>
              <div className="mt-3 font-semibold text-ink-900">{b.title}</div>
              <div className="text-xs text-slate-500">{b.desc}</div>
              {!b.unlocked && b.progress !== undefined && (
                <div className="mt-3">
                  <ProgressBar value={b.progress} />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Activity */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Assessments", d.counts.assessments, "Completed tests", FileText],
          ["Practice", d.counts.practice, `${d.counts.solved} solved`, Code2],
          ["Interviews", d.counts.interviews, "Evaluated rounds", Bot],
          ["Roadmap", `${d.roadmap.stagesDone}/${d.roadmap.totalStages}`, "Stages done", Map],
        ].map(([label, n, sub, Icon]) => (
          <div key={label} className="card">
            <Icon className="size-5 text-ink-600" />
            <div className="mt-3 text-[11px] font-semibold text-slate-500">{label}</div>
            <div className="text-2xl font-extrabold text-ink-900">{n}</div>
            <div className="text-xs text-emerald-700">{sub}</div>
          </div>
        ))}
      </div>

      {d.recent.length > 0 && (
        <div className="card">
          <h3 className="mb-3 font-bold text-ink-900">Recent activity</h3>
          <ul className="divide-y divide-slate-100">
            {d.recent.map((a) => (
              <li key={a._id} className="flex items-center justify-between py-2.5 text-sm">
                <span>
                  <span className="chip mr-2 bg-slate-100 text-slate-500">{a.kind}</span>
                  {a.title}
                </span>
                {a.score !== undefined && a.score !== null && <span className="font-semibold text-ink-900">{a.score}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function JourneyCard({ journey }) {
  const next = journey.steps[journey.current];
  return (
    <section aria-labelledby="journey-title" className="card space-y-5 p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Caps className="text-slate-500">Your placement journey</Caps>
          <h2 id="journey-title" className="mt-1 text-2xl font-black tracking-[-0.03em] text-ink-950">
            {journey.finished ? "You made it. Congratulations!" : `${journey.completed} of ${journey.steps.length} milestones`}
          </h2>
        </div>
        <div className="w-full max-w-56">
          <ProgressBar value={(journey.completed / journey.steps.length) * 100} color="bg-aqua-500" />
        </div>
      </div>

      <JourneyPath journey={journey} />

      {!journey.finished && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-cloud-200 pt-5">
          <div className="min-w-0">
            <Caps className="text-slate-500">Next step</Caps>
            <p className="mt-1 text-sm text-slate-600">
              <b className="text-ink-950">{next.title}.</b> {next.hint}
            </p>
          </div>
          <Link to={next.to} className="btn-accent shrink-0">
            {next.progress > 0 ? "Continue" : "Start"} <ArrowRight className="size-4" />
          </Link>
        </div>
      )}
    </section>
  );
}
