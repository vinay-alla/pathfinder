// Building blocks shared by the college and mentor portals: score tiles, bars,
// roadmap stages, risk flags and recent activity.
import { AlertTriangle } from "lucide-react";
import { ProgressBar } from "./ui.jsx";
import Spinner from "./Spinner.jsx";
import { METRIC_LABELS, fmtDay } from "../lib/progress.js";

export function StatTile({ label, value, icon: Icon, tone = "text-slate-500", hint }) {
  return (
    <div className="card">
      <div className={`flex items-center gap-1.5 text-[11px] font-semibold uppercase ${tone}`}>
        {Icon && <Icon className="size-3.5" />} {label}
      </div>
      <div className="mt-2 text-3xl font-extrabold text-aubergine-900">{value}</div>
      {hint && <div className="mt-1 text-xs text-slate-500">{hint}</div>}
    </div>
  );
}

// Single-hue horizontal bars with direct value labels
export function BarCard({ title, subtitle, rows, unit, max: fixedMax, suffix = "" }) {
  const max = fixedMax || Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="card">
      <h3 className="font-bold text-aubergine-900">{title}</h3>
      {subtitle && <p className="mb-4 text-xs text-slate-500">{subtitle}</p>}
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">No data yet</p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((r) => (
            <div key={r.label} className="group grid grid-cols-[7.5rem_1fr_2.5rem] items-center gap-3 text-sm" title={`${r.label}: ${r.value}${suffix} ${unit}`}>
              <span className="truncate text-slate-600">{r.label}</span>
              <div className="h-3 w-full rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all ${r.color || "bg-aubergine-600 group-hover:bg-aubergine-700"}`}
                  style={{ width: r.value > 0 ? `max(${(r.value / max) * 100}%, 6px)` : 0 }}
                />
              </div>
              <span className="text-right font-semibold text-aubergine-900">
                {r.value}
                {suffix}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function MetricBars({ metrics }) {
  return (
    <div className="space-y-3">
      {METRIC_LABELS.map(([k, l]) => (
        <div key={k}>
          <div className="mb-1 flex justify-between text-sm">
            <span>{l}</span>
            <span className="font-semibold text-aubergine-900">{metrics[k]}%</span>
          </div>
          <ProgressBar value={metrics[k]} />
        </div>
      ))}
    </div>
  );
}

export function RiskChips({ risks, max = 3 }) {
  if (!risks?.length) return <span className="chip bg-emerald-50 text-emerald-700">On track</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {risks.slice(0, max).map((r) => (
        <span key={r} className="chip gap-1 bg-red-50 text-red-600">
          <AlertTriangle className="size-3" /> {r}
        </span>
      ))}
      {risks.length > max && <span className="chip bg-slate-100 text-slate-500">+{risks.length - max}</span>}
    </div>
  );
}

export function RoadmapStages({ stages }) {
  if (!stages.length) return <p className="text-sm text-slate-500">No roadmap generated yet.</p>;
  return (
    <ol className="space-y-3">
      {stages.map((s, i) => (
        <li key={s.title + i}>
          <div className="mb-1 flex justify-between gap-2 text-sm">
            <span className="truncate">
              <span className="mr-1 text-slate-500">{i + 1}.</span> {s.title}
            </span>
            <span className="shrink-0 text-xs text-slate-500">
              {s.done}/{s.total} topics
            </span>
          </div>
          <ProgressBar value={s.progress} color={s.progress === 100 ? "bg-emerald-500" : "bg-marigold-500"} />
        </li>
      ))}
    </ol>
  );
}

export function ActivityList({ items }) {
  if (!items.length) return <p className="text-sm text-slate-500">No activity yet.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {items.map((a, i) => (
        <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
          <span className="min-w-0 truncate">
            <span className="chip mr-2 bg-slate-100 text-slate-500 uppercase">{a.kind}</span>
            {a.title}
          </span>
          <span className="flex shrink-0 items-center gap-3">
            {a.score !== undefined && a.score !== null && <span className="font-semibold text-aubergine-900">{a.score}</span>}
            {a.at && <span className="text-xs text-slate-500">{fmtDay(a.at)}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Loading() {
  return (
    <div className="grid h-64 place-items-center">
      <Spinner />
    </div>
  );
}
