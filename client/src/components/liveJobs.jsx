import { ExternalLink, Globe } from "lucide-react";
import { Select } from "./ui.jsx";
import { ago } from "../lib/time.js";

export function LiveFilters({ filters, set, sources, platform }) {
  const check = (k, label) => (
    <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm text-slate-700">
      <input type="checkbox" className="size-4 accent-ink-600" checked={filters[k] === "1"} onChange={(e) => set(k)(e.target.checked ? "1" : "")} />
      {label}
    </label>
  );
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
      <div className="w-48">
        <Select
          ariaLabel="Source"
          value={filters.source}
          onChange={set("source")}
          options={[["", "All sources"], ...(platform ? [["platform", "Pathfinder recruiters"], ["market", "Live listings"]] : []), ...sources.map((s) => [s.id, s.name])]}
        />
      </div>
      <div className="w-40">
        <Select ariaLabel="Posted" value={filters.days} onChange={set("days")} options={[["", "Any date"], ["1", "Last 24 hours"], ["7", "Last 7 days"], ["14", "Last 14 days"]]} />
      </div>
      <input className="input w-44" aria-label="Location" placeholder="City or country" value={filters.location} onChange={(e) => set("location")(e.target.value)} />
      {check("remote", "Remote only")}
      {check("english", "Written in English")}
    </div>
  );
}

/** Where the listings come from and how fresh they are. */
export function FeedStatus({ market }) {
  if (!market.sources.length || !market.updatedAt)
    return (
      <p role="status" className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-600">
        Live listings from other job sites aren&apos;t available right now.
      </p>
    );
  const failing = market.sources.filter((s) => s.failing).map((s) => s.name);
  return (
    <div role="status" className="text-xs text-slate-600">
      <span className={market.stale ? "font-semibold text-amber-700" : ""}>
        Live listings updated {ago(market.updatedAt)}
        {market.stale && ", so some may have closed"}
      </span>
      . From{" "}
      {market.sources.map((s, i) => (
        <span key={s.id}>
          {i > 0 && ", "}
          <a className="font-semibold underline" href={s.homepage} target="_blank" rel="noreferrer" title={s.about}>
            {s.name}
          </a>{" "}
          ({s.count})
        </span>
      ))}
      .{failing.length > 0 && ` ${failing.join(" and ")} didn't answer last time, so its listings are older.`} Neither covers India well: most are remote or in Germany.
    </div>
  );
}

export function SourceBadge({ job }) {
  return job.url ? (
    <span className="chip gap-1 border border-slate-200 bg-white text-slate-600">
      <Globe className="size-3" /> {job.sourceName}
    </span>
  ) : (
    <span className="chip bg-ink-50 text-ink-700">Pathfinder</span>
  );
}

export function JobFacts({ job }) {
  return (
    <>
      {job.remote && !/remote/i.test(job.location) && <span>Remote</span>}
      {job.lang === "de" && <span>Written in German</span>}
    </>
  );
}

export function ViewListing({ job }) {
  return (
    <a className="btn-accent" href={job.url} target="_blank" rel="noreferrer">
      Apply on {job.sourceName} <ExternalLink className="size-4" />
      <span className="sr-only">(opens in a new tab)</span>
    </a>
  );
}
