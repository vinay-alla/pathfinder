import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, BookOpen, CheckCircle2, ChevronDown, Circle, Clock, Map, PlayCircle, Trophy } from "lucide-react";
import { api } from "../../lib/api.js";
import { ErrorNote, PageHeader, ProgressBar } from "../../components/ui.jsx";
import Spinner from "../../components/Spinner.jsx";

const STATUS = {
  completed: ["Completed", "bg-emerald-50 text-emerald-700"],
  in_progress: ["In progress", "bg-aubergine-50 text-aubergine-700"],
  not_started: ["Not started", "bg-slate-100 text-slate-500"],
};

export default function Learn() {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);

  useEffect(() => {
    api("/learn")
      .then((r) => {
        setD(r);
        setOpen(r.continue?.module ?? 0);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (!d) return error ? <ErrorNote error={error} /> : <div className="grid h-64 place-items-center"><Spinner /></div>;

  if (!d.modules.length)
    return (
      <div className="space-y-6">
        <PageHeader tag="Learn Module" title="Synced Learning Modules" subtitle="Courses built from your AI roadmap, with lessons, quizzes and progress tracking." />
        <div className="card grid place-items-center gap-3 py-16 text-center">
          <Map className="size-12 text-aubergine-600" />
          <p className="max-w-sm text-slate-500">Your learning modules are created from your roadmap. Generate a roadmap first and each stage becomes a module.</p>
          <Link to="/app/roadmap" className="btn-primary">
            Generate my roadmap <ArrowRight className="size-4" />
          </Link>
        </div>
      </div>
    );

  const { stats } = d;
  const overall = stats.lessons ? Math.round((stats.lessonsDone / stats.lessons) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        tag="Learn Module"
        title="Synced Learning Modules"
        subtitle="Every roadmap stage is a module and every topic a lesson. Completing lessons updates your roadmap automatically."
        right={
          <Link to="/app/roadmap" className="btn-ghost">
            <Map className="size-4" /> View roadmap
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Overall progress", `${overall}%`],
          ["Lessons completed", `${stats.lessonsDone} / ${stats.lessons}`],
          ["Modules completed", `${stats.modulesCompleted} / ${stats.modules}`],
          ["Average quiz score", stats.avgQuiz !== null ? `${stats.avgQuiz}%` : "–"],
        ].map(([l, v]) => (
          <div key={l} className="card">
            <div className="text-[11px] font-semibold text-slate-500 uppercase">{l}</div>
            <div className="mt-1 text-2xl font-extrabold text-aubergine-900">{v}</div>
          </div>
        ))}
      </div>

      {d.continue ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-br from-aubergine-950 to-aubergine-700 p-6 text-white shadow">
          <div>
            <div className="text-[11px] font-semibold text-aubergine-200 uppercase">Continue where you left off</div>
            <div className="mt-1 text-xl font-bold">{d.continue.title}</div>
            <div className="text-sm text-aubergine-100">{d.continue.moduleTitle}</div>
          </div>
          <Link to={`/app/learn/${d.continue.module}/${d.continue.lesson}`} className="btn bg-white text-aubergine-900 hover:bg-aubergine-50">
            <PlayCircle className="size-4" /> Continue lesson
          </Link>
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-800">
          <Trophy className="size-6" /> You've completed every lesson in your roadmap. Great work!
        </div>
      )}

      <div className="space-y-3">
        {d.modules.map((m) => {
          const [label, chip] = STATUS[m.status];
          return (
            <div key={m.index} className="card p-0">
              <button className="flex w-full items-center gap-4 p-5 text-left" onClick={() => setOpen(open === m.index ? null : m.index)}>
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-aubergine-50 text-aubergine-700">
                  <BookOpen className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="chip bg-slate-100 text-slate-600">{m.level}</span>
                    <span className="chip gap-1 bg-slate-100 text-slate-600">
                      <Clock className="size-3" /> {m.weeks === 1 ? "~1 week" : `~${m.weeks} weeks`}
                    </span>
                    <span className={`chip ${chip}`}>{label}</span>
                  </div>
                  <div className="mt-1.5 font-bold text-aubergine-900">
                    Module {m.index + 1}: {m.title}
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <div className="max-w-xs flex-1">
                      <ProgressBar value={m.progress} color={m.status === "completed" ? "bg-emerald-500" : "bg-aubergine-600"} />
                    </div>
                    <span className="text-xs text-slate-500">
                      {m.done}/{m.lessons.length} lessons · {m.progress}%
                    </span>
                  </div>
                </div>
                <ChevronDown className={`size-5 shrink-0 text-slate-500 transition ${open === m.index ? "rotate-180" : ""}`} />
              </button>
              {open === m.index && (
                <div className="space-y-1 border-t border-slate-100 p-3">
                  {m.description && <p className="px-2 pb-2 text-sm text-slate-500">{m.description}</p>}
                  {m.lessons.map((l) => (
                    <Link
                      key={l.index}
                      to={`/app/learn/${m.index}/${l.index}`}
                      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-aubergine-50/60"
                    >
                      {l.done ? <CheckCircle2 className="size-5 shrink-0 text-emerald-500" /> : <Circle className="size-5 shrink-0 text-slate-300" />}
                      <span className="text-xs text-slate-500">Lesson {l.index + 1}</span>
                      <span className={`flex-1 ${l.done ? "text-slate-500" : "font-medium text-aubergine-900"}`}>{l.title}</span>
                      {l.quizScore !== null && <span className="chip bg-aubergine-50 text-aubergine-700">Quiz {l.quizScore}%</span>}
                      <ArrowRight className="size-4 text-slate-300" />
                    </Link>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
