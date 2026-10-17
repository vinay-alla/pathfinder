import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Award, BookOpen, Bot, ClipboardCheck, Code2, FileText, Flame, FolderGit2, Map, MessagesSquare, Target, Trophy } from "lucide-react";
import { api } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import { ErrorNote, ProgressBar } from "../../components/ui.jsx";
import Spinner from "../../components/Spinner.jsx";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good Morning" : h < 17 ? "Good Afternoon" : "Good Evening";
}

export default function Home() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [learn, setLearn] = useState(null);

  useEffect(() => {
    api("/dashboard").then(setD).catch((e) => setError(e.message));
    api("/learn").then(setLearn).catch(() => {});
  }, []);

  if (error) return <ErrorNote error={error} />;
  if (!d) return <div className="grid h-64 place-items-center"><Spinner /></div>;

  const metrics = [
    { label: "Skill Readiness", value: d.metrics.skillReadiness, icon: Target, color: "bg-blue-500" },
    { label: "Coding Score", value: d.metrics.codingScore, icon: Code2, color: "bg-teal-500" },
    { label: "Assessment Score", value: d.metrics.assessmentScore, icon: ClipboardCheck, color: "bg-amber-500" },
    { label: "Interview Readiness", value: d.metrics.interviewReadiness, icon: Bot, color: "bg-violet-500" },
    { label: "Resume Score", value: d.metrics.resumeScore, icon: FileText, color: "bg-rose-500" },
    { label: "Communication", value: d.metrics.communicationScore, icon: MessagesSquare, color: "bg-sky-500" },
    { label: "Portfolio", value: d.metrics.portfolioScore, icon: FolderGit2, color: "bg-indigo-500" },
  ];

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-br from-navy-950 via-navy-900 to-brand-600 p-7 text-white shadow-lg">
        <div>
          <span className="chip bg-white/10 text-blue-100">PERSONALIZED HOME HUB</span>
          <h1 className="mt-3 text-3xl font-extrabold md:text-4xl">
            {greeting()}, {user.name.split(" ")[0]}! 👋
          </h1>
          <p className="mt-2 text-sm text-blue-100">
            Role target: <b className="text-white">{user.targetRole || "Not set"}</b> · Employability index:{" "}
            <span className="chip bg-emerald-400/20 text-emerald-200">{d.employability}%</span>
          </p>
        </div>
        <Link to="/app/skill-gap" className="btn bg-brand-500 text-white hover:bg-brand-600">
          Analyze my skills <ArrowRight className="size-4" />
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Streak */}
        <div className="card">
          <div className="flex items-center justify-between">
            <span className="label">Learning streak</span>
            <span className="grid size-8 place-items-center rounded-lg bg-orange-50 text-orange-500">
              <Flame className="size-4" />
            </span>
          </div>
          <div className="mt-1 text-4xl font-extrabold text-navy-900">
            {d.streak} <span className="text-xl">Days</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">Keep learning daily to maintain recruiter priority placement boost!</p>
          <div className="mt-4 flex justify-between">
            {d.week.map((w) => (
              <div key={w.day} className="text-center">
                <div className={`grid size-8 place-items-center rounded-full text-[10px] font-bold ${w.active ? "bg-orange-500 text-white" : "bg-slate-100 text-slate-400"}`}>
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
              <span className="label text-brand-500!">Active career roadmap</span>
              <h2 className="text-lg font-bold text-navy-900">{user.targetRole ? `${user.targetRole} Track` : "No roadmap yet"}</h2>
            </div>
            <Link to="/app/roadmap" className="btn-ghost py-1.5 text-xs">
              {d.roadmap.totalStages ? "View roadmap" : "Generate"} <ArrowRight className="size-3.5" />
            </Link>
          </div>
          {d.roadmap.totalStages ? (
            <>
              <div className="mt-5 flex justify-between text-xs">
                <span className="text-slate-500">
                  Active: <b className="text-navy-900">{d.roadmap.currentStage}</b>
                </span>
                <span className="font-semibold text-brand-500">{d.roadmap.progress}% overall</span>
              </div>
              <div className="mt-2">
                <ProgressBar value={d.roadmap.progress} />
              </div>
              <p className="mt-2 text-xs text-slate-400">
                Completed: {d.roadmap.stagesDone} / {d.roadmap.totalStages} stages
              </p>
            </>
          ) : (
            <p className="mt-4 text-sm text-slate-500">Generate an AI roadmap tailored to your role, level and study time.</p>
          )}
        </div>
      </div>

      {/* Metrics */}
      <div>
        <h3 className="label mb-3 text-brand-500!">Live employability metrics</h3>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {metrics.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="card">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-500 uppercase">{label}</span>
                <span className={`grid size-8 place-items-center rounded-lg text-white ${color}`}>
                  <Icon className="size-4" />
                </span>
              </div>
              <div className="mt-3 text-2xl font-extrabold text-navy-900">{value}%</div>
              <div className="mt-2">
                <ProgressBar value={value} color={color} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Synced learning modules */}
      {learn?.modules.length > 0 && (
        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-[11px] font-semibold tracking-wider text-brand-500 uppercase">
              <BookOpen className="size-4" /> Synced learning modules
            </h3>
            <Link to="/app/learn" className="text-xs font-semibold text-brand-500 hover:underline">
              View all modules →
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {learn.modules.slice(0, 4).map((m) => {
              const next = m.lessons.find((l) => !l.done) || m.lessons[0];
              return (
                <div key={m.index} className="flex flex-col rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="chip bg-slate-100 text-slate-600">{m.level}</span>
                    <span className="text-slate-400">{m.weeks === 1 ? "~1 week" : `~${m.weeks} weeks`}</span>
                  </div>
                  <div className="mt-2 line-clamp-2 text-sm font-semibold text-navy-900">{m.title}</div>
                  <div className="mt-auto pt-3">
                    <div className="mb-1 flex justify-between text-xs text-slate-500">
                      <span>Progress</span>
                      <span className="font-semibold text-brand-500">{m.progress}%</span>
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
              <h3 className="font-bold text-navy-900">Achievements & Badges</h3>
              <p className="text-xs text-slate-500">Earn career milestone badges as you progress</p>
            </div>
          </div>
          <span className="chip bg-amber-50 text-amber-700">
            {d.badges.filter((b) => b.unlocked).length} of {d.badges.length} unlocked
          </span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {d.badges.map((b) => (
            <div key={b.id} className={`rounded-xl border p-4 ${b.unlocked ? "border-brand-500 bg-blue-50/50" : "border-slate-200"}`}>
              <div className="flex items-center justify-between">
                <Award className={`size-7 ${b.unlocked ? "text-brand-500" : "text-slate-300"}`} />
                <span className={`chip ${b.unlocked ? "bg-brand-500 text-white" : "bg-slate-100 text-slate-400"}`}>
                  {b.unlocked ? "UNLOCKED" : "IN PROGRESS"}
                </span>
              </div>
              <div className="mt-3 font-semibold text-navy-900">{b.title}</div>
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
            <Icon className="size-5 text-brand-500" />
            <div className="mt-3 text-[11px] font-semibold text-slate-500 uppercase">{label}</div>
            <div className="text-2xl font-extrabold text-navy-900">{n}</div>
            <div className="text-xs text-emerald-600">{sub}</div>
          </div>
        ))}
      </div>

      {d.recent.length > 0 && (
        <div className="card">
          <h3 className="mb-3 font-bold text-navy-900">Recent activity</h3>
          <ul className="divide-y divide-slate-100">
            {d.recent.map((a) => (
              <li key={a._id} className="flex items-center justify-between py-2.5 text-sm">
                <span>
                  <span className="chip mr-2 bg-slate-100 text-slate-500 uppercase">{a.kind}</span>
                  {a.title}
                </span>
                {a.score !== undefined && a.score !== null && <span className="font-semibold text-navy-900">{a.score}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
