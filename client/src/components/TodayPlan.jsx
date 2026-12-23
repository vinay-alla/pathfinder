import { useEffect, useState } from "react";
import { useLoad } from "../lib/useLoad.js";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarCheck, CheckCircle2, Circle, Coffee, Flag } from "lucide-react";
import { api } from "../lib/api.js";
import { ErrorNote, ProgressBar } from "./ui.jsx";

const PACE = {
  "on-track": ["On track", "bg-emerald-50 text-emerald-700"],
  behind: ["Behind", "bg-amber-50 text-amber-700"],
  done: ["Roadmap done", "bg-emerald-50 text-emerald-700"],
  passed: ["Date passed", "bg-slate-100 text-slate-600"],
  "no-roadmap": ["No roadmap yet", "bg-slate-100 text-slate-600"],
};
const tomorrow = () => new Date(Date.now() + 864e5).toLocaleDateString("en-CA");
const fmtDay = (d) => new Date(d + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

/** Today's tasks, picked by the server from the student's weakest areas. Ticks come from real activity. */
export default function TodayPlan() {
  const { data: plan, setData: setPlan, error, reload: load, retry } = useLoad("/progress/plan");

  useEffect(() => {
    // Coming back from a task should tick it
    const onFocus = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onFocus);
    return () => document.removeEventListener("visibilitychange", onFocus);
  }, [load]);

  if (error && !plan)
    return (
      <section className="card space-y-3" aria-labelledby="plan-title">
        <h2 id="plan-title" className="text-lg font-bold text-ink-900">
          Today's plan
        </h2>
        <ErrorNote error={error} onRetry={retry} />
      </section>
    );
  if (!plan)
    return (
      <section className="card animate-pulse space-y-3" role="status" aria-label="Loading today's plan">
        <div className="h-5 w-40 rounded bg-slate-100" />
        <div className="h-12 rounded-xl bg-slate-100" />
        <div className="h-12 rounded-xl bg-slate-100" />
      </section>
    );

  const next = plan.tasks.find((t) => !t.done);
  const all = plan.tasks.length > 0 && !next;
  return (
    <section className="card space-y-4" aria-labelledby="plan-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="plan-title" className="flex items-center gap-2 text-lg font-bold text-ink-900">
            <CalendarCheck className="size-5 text-ink-600" /> Today's plan
          </h2>
          <p className="text-sm text-slate-500">
            {plan.restDay
              ? "A rest day in your study schedule. One small thing keeps your streak."
              : all
                ? "All done for today. Great work!"
                : `${plan.done} of ${plan.tasks.length} done · about ${plan.minutes} minutes in total`}
          </p>
        </div>
        <TargetDate pace={plan.pace} onChange={(pace) => setPlan((p) => ({ ...p, pace }))} />
      </div>
      <ProgressBar value={plan.tasks.length ? (plan.done / plan.tasks.length) * 100 : 0} color="bg-emerald-500" />
      <ul className="space-y-2">
        {plan.tasks.map((t) => (
          <li key={t.id}>
            <Link
              to={t.to}
              className={`group flex items-center gap-3 rounded-xl border px-4 py-3 transition ${t.done ? "border-emerald-100 bg-emerald-50/50" : t === next ? "border-ink-200 bg-ink-50/40 hover:border-ink-300" : "border-slate-200 hover:bg-slate-50"}`}
            >
              {t.done ? <CheckCircle2 className="size-5 shrink-0 text-emerald-500" aria-label="Done" /> : plan.restDay ? <Coffee className="size-5 shrink-0 text-slate-400" /> : <Circle className="size-5 shrink-0 text-slate-300" aria-label="Not done" />}
              <span className="min-w-0 flex-1">
                <span className={`block text-sm font-semibold ${t.done ? "text-slate-500 line-through" : "text-ink-900"}`}>{t.title}</span>
                <span className="block truncate text-xs text-slate-500">{t.why}</span>
              </span>
              <span className="shrink-0 text-xs text-slate-500">{t.minutes} min</span>
              {!t.done && <ArrowRight className="size-4 shrink-0 text-slate-400 transition group-hover:translate-x-0.5" />}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function TargetDate({ pace, onChange }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  const save = async (value) => {
    setError("");
    try {
      const r = await api("/progress/target", { method: "PUT", body: { targetDate: value || null } });
      onChange(r.pace);
      setEditing(false);
    } catch (e) {
      setError(e.message);
    }
  };

  if (editing || error)
    return (
      <div className="flex flex-col items-end gap-1">
        <label className="flex items-center gap-2 text-xs text-slate-500">
          Ready by
          <input type="date" className="input w-40 py-1.5" defaultValue={pace?.targetDate || ""} min={tomorrow()} onChange={(e) => e.target.value && save(e.target.value)} autoFocus />
        </label>
        <div className="flex gap-3 text-xs">
          {pace && (
            <button className="text-slate-500 hover:underline" onClick={() => save(null)}>
              Remove date
            </button>
          )}
          <button
            className="text-slate-500 hover:underline"
            onClick={() => {
              setEditing(false);
              setError("");
            }}
          >
            Cancel
          </button>
        </div>
        {error && <p className="text-xs text-red-700">{error}</p>}
      </div>
    );

  if (!pace)
    return (
      <button className="btn-ghost py-1.5 text-xs" onClick={() => setEditing(true)}>
        <Flag className="size-3.5" /> Set a target date
      </button>
    );

  const [label, tone] = PACE[pace.status];
  return (
    <button className="flex flex-col items-end text-right" onClick={() => setEditing(true)} title="Change target date">
      <span className={`chip ${tone}`}>{label}</span>
      <span className="mt-1 text-xs text-slate-500">
        Ready by {fmtDay(pace.targetDate)}
        {pace.daysLeft >= 0 && ` · ${pace.daysLeft} days left`}
      </span>
      {pace.status === "behind" && (
        <span className="text-xs text-amber-700">
          {pace.left} lessons left: about {pace.needed} a week needed, you've been doing {pace.recent}
        </span>
      )}
    </button>
  );
}
