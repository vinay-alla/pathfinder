import { ArrowDown, ArrowUp, TrendingUp } from "lucide-react";
import { basis } from "../lib/demand.js";
import { ErrorNote } from "./ui.jsx";
import { ago } from "../lib/time.js";

const LEVEL = { High: "bg-emerald-50 text-emerald-700", Medium: "bg-amber-50 text-amber-700", Low: "bg-slate-100 text-slate-600" };

function Change({ value }) {
  if (!value) return null;
  const Icon = value > 0 ? ArrowUp : ArrowDown;
  return (
    <span className="inline-flex items-center whitespace-nowrap">
      <Icon className="size-3" aria-hidden="true" />
      <span className="sr-only">{value > 0 ? "up" : "down"} </span>
      {Math.abs(value)}% this week
    </span>
  );
}

export function DemandChip({ skill, demand }) {
  if (!skill) return null;
  return (
    <span className={`chip gap-1 ${LEVEL[skill.level]}`} title={`${skill.skill}: in ${skill.share}% of ${basis(demand)}`}>
      Demand: {skill.level} <Change value={skill.change} />
    </span>
  );
}

/** Where the demand figures come from. Shown wherever they're used. */
export function DemandSource({ demand }) {
  return (
    <p className="text-xs text-slate-500">
      Based on {demand.listings} {demand.role ? `${demand.role} adverts` : "technology job adverts"} posted in the last {demand.days} days on{" "}
      {demand.sources.map((s, i) => (
        <span key={s.name}>
          {i > 0 && " and "}
          <a className="underline" href={s.homepage} target="_blank" rel="noreferrer">
            {s.name}
          </a>
        </span>
      ))}
      , updated {ago(demand.updatedAt)}. Mostly remote or in Germany, so use it as a guide for India, not a measure of it.
    </p>
  );
}

export default function MarketPulse({ demand, role, action, limit = 8 }) {
  const skills = demand?.available ? demand.skills.slice(0, limit) : [];
  const max = skills[0]?.share || 1;
  return (
    <section className="card space-y-4" aria-labelledby="market-pulse">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="market-pulse" className="flex items-center gap-2 font-bold text-ink-900">
            <TrendingUp className="size-5 text-ink-600" /> Market pulse
          </h2>
          <p className="text-sm text-slate-500">
            {demand?.available && !demand.role && role ? `Too few ${role} adverts right now, so this covers all technology jobs` : `Skills employers ask for${role ? ` in ${role} jobs` : ""}`}
          </p>
        </div>
        {action}
      </div>
      {!demand ? (
        <div className="h-40 animate-pulse rounded-xl bg-slate-100" role="status" aria-label="Loading market data" />
      ) : demand.error ? (
        <ErrorNote error={demand.error} onRetry={demand.retry} />
      ) : !demand.available ? (
        <p className="py-6 text-center text-sm text-slate-500">There isn&apos;t enough live job data yet. This fills in as listings are collected.</p>
      ) : (
        <>
          <ol className="space-y-1">
            {skills.map((s) => (
              <li key={s.skill} className="grid grid-cols-[minmax(7rem,2fr)_3fr_2.75rem] items-center gap-3 rounded-lg px-1 py-1 text-sm hover:bg-slate-50" title={`${s.skill} appears in ${s.share}% of these adverts`}>
                <span className="min-w-0 leading-tight">
                  <span className="block truncate text-ink-900">{s.skill}</span>
                  <span className="text-xs text-slate-600">
                    <Change value={s.change} />
                  </span>
                </span>
                <span aria-hidden="true" className="h-3">
                  <span className="block h-full rounded-r bg-ink-600" style={{ width: `${(s.share / max) * 100}%` }} />
                </span>
                <b className="text-right text-ink-900 tabular-nums">{s.share}%</b>
              </li>
            ))}
          </ol>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            {[
              ["Hiring most", demand.companies],
              ["Where", demand.locations],
            ].map(([label, list]) => (
              <div key={label}>
                <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                <dd className="text-slate-700">{list.slice(0, 4).map((x) => `${x.name} (${x.n})`).join(", ")}</dd>
              </div>
            ))}
          </dl>
          <DemandSource demand={demand} />
        </>
      )}
    </section>
  );
}
