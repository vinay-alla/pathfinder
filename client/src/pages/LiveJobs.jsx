import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Search, Wallet } from "lucide-react";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";
import Logo from "../components/Logo.jsx";
import { ErrorNote } from "../components/ui.jsx";
import { Loading } from "../components/progress.jsx";
import { FeedStatus, JobFacts, LiveFilters, SourceBadge, ViewListing } from "../components/liveJobs.jsx";
import { EMPTY_FILTERS, toQuery } from "../lib/jobFilters.js";

// Open to everyone: Remotive's terms don't allow keeping its listings behind a sign-up
export default function LiveJobs() {
  const { user } = useAuth();
  const [filters, setFilters] = useState({ q: "", ...EMPTY_FILTERS });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(
    () =>
      api(`/market/jobs?${toQuery({ ...filters, page })}`)
        .then((d) => {
          setData(d);
          setError("");
        })
        .catch((e) => setError(e.message)),
    [filters, page]
  );
  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);
  const set = (k) => (v) => {
    setPage(1);
    setFilters((f) => ({ ...f, [k]: v }));
  };

  return (
    <div className="min-h-screen">
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
        <Link to="/">
          <Logo />
        </Link>
        <Link to={user ? "/app/jobs" : "/login"} className="btn-ghost">
          {user ? "Back to my jobs" : "Sign in"}
        </Link>
      </header>
      <main className="mx-auto max-w-4xl space-y-5 px-6 py-10">
        <div>
          <h1 className="text-3xl font-extrabold text-ink-900">Live jobs</h1>
          <p className="mt-2 max-w-2xl text-slate-600">Technology jobs from other job sites, collected several times a day. Each one opens on the site that lists it. No account needed.</p>
        </div>
        <label className="relative block">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
          <input className="input pl-9" aria-label="Search jobs" placeholder="Search by title, company or skill" value={filters.q} onChange={(e) => set("q")(e.target.value)} />
        </label>
        <LiveFilters filters={filters} set={set} sources={data?.market.sources || []} />
        {data && <FeedStatus market={data.market} />}
        <ErrorNote error={error} />
        {!data && !error && <Loading />}
        {data?.total === 0 && data.market.updatedAt && <p className="card py-10 text-center text-slate-600">No listings match these filters. Try a wider search.</p>}
        <ul className="space-y-4">
          {data?.jobs.map((j) => (
            <li key={j.id} className="card space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-ink-900">{j.title}</h2>
                  <p className="text-sm text-slate-600">{j.company}</p>
                  <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    {j.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="size-3.5" /> {j.location}
                      </span>
                    )}
                    {j.type && <span>{j.type}</span>}
                    {j.pay && (
                      <span className="flex items-center gap-1">
                        <Wallet className="size-3.5" /> {j.pay}
                      </span>
                    )}
                    <span>Posted {new Date(j.postedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
                    <JobFacts job={j} />
                  </div>
                </div>
                <SourceBadge job={j} />
              </div>
              <p className="line-clamp-3 text-sm text-slate-600">{j.description}</p>
              <div className="flex flex-wrap gap-1.5">
                {j.skills.slice(0, 10).map((s) => (
                  <span key={s} className="chip bg-slate-100 text-slate-600">
                    {s}
                  </span>
                ))}
              </div>
              <ViewListing job={j} />
            </li>
          ))}
        </ul>
        {data?.pages > 1 && (
          <div className="flex items-center justify-center gap-3 text-sm">
            <button className="btn-ghost py-1.5" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            <span className="text-slate-500">
              Page {data.page} of {data.pages}
            </span>
            <button className="btn-ghost py-1.5" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
              Next
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
