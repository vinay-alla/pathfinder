import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Briefcase, CalendarClock, Check, ChevronDown, MapPin, Plus, Search, Send, Wallet } from "lucide-react";
import { api, post } from "../../lib/api.js";
import { useLive } from "../../lib/realtime.js";
import { fmtWhen } from "../../lib/notifications.js";
import { ErrorNote, LoadingButton, PageHeader, Select } from "../../components/ui.jsx";
import { FeedStatus, JobFacts, LiveFilters, SourceBadge, ViewListing } from "../../components/liveJobs.jsx";
import { EMPTY_FILTERS, toQuery } from "../../lib/jobFilters.js";
import { Loading } from "../../components/progress.jsx";

const STAGES = [
  ["applied", "Applied"],
  ["shortlisted", "Shortlisted"],
  ["interview", "Interview"],
  ["hired", "Offer"],
];

const matchTone = (s) => (s >= 75 ? "bg-emerald-50 text-emerald-700" : s >= 50 ? "bg-amber-50 text-amber-700" : "bg-slate-100 text-slate-600");

export default function Jobs() {
  const [tab, setTab] = useState("open");
  const [apps, setApps] = useState(null);
  const loadApps = useCallback(() => api("/jobs/applications").then((r) => setApps(r.applications)).catch(() => setApps([])), []);
  useEffect(() => {
    loadApps();
  }, [loadApps]);
  useLive("applications", loadApps);

  return (
    <div className="space-y-6">
      <PageHeader tag="Jobs" title="Jobs" subtitle="Openings from recruiters on Pathfinder and live listings from other job sites, ranked by how well they fit your profile. Applying here shares your resume and scores with that recruiter only; live listings open on their own site." />
      <div role="tablist" className="glass flex w-fit gap-1 rounded-full p-1">
        {[
          ["open", "Open jobs"],
          ["mine", `My applications${apps?.length ? ` (${apps.length})` : ""}`],
        ].map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={`pill-tab ${tab === id ? "pill-tab-active" : ""}`} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      {tab === "open" ? <OpenJobs onApplied={loadApps} /> : <Applications apps={apps} onChange={loadApps} onBrowse={() => setTab("open")} />}
    </div>
  );
}

function OpenJobs({ onApplied }) {
  const [params] = useSearchParams();
  const [filters, setFilters] = useState({ q: "", type: "", sort: "match", ...EMPTY_FILTERS, source: params.get("source") || "" });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    const params = toQuery({ ...filters, page });
    return api(`/jobs?${params}`)
      .then((d) => {
        setData(d);
        setError("");
      })
      .catch((e) => setError(e.message));
  }, [filters, page]);
  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);
  useLive("market", load);
  const narrowed = Object.entries(filters).some(([k, v]) => k !== "sort" && k !== "english" && v);
  const set = (k) => (v) => {
    setPage(1);
    setFilters((f) => ({ ...f, [k]: v }));
  };

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem_12rem]">
        <label className="relative">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
          <input className="input pl-9" aria-label="Search jobs" placeholder="Search by title, company, skill or city" value={filters.q} onChange={(e) => set("q")(e.target.value)} />
        </label>
        <Select ariaLabel="Job type" value={filters.type} onChange={set("type")} options={[["", "All types"], "Full-time", "Internship", "Part-time", "Contract"]} />
        <Select
          ariaLabel="Sort jobs"
          value={filters.sort}
          onChange={set("sort")}
          options={[
            ["match", "Best match first"],
            ["new", "Newest first"],
          ]}
        />
      </div>
      <LiveFilters filters={filters} set={set} sources={data?.market.sources || []} platform />
      {data && <FeedStatus market={data.market} />}
      <ErrorNote error={error} />
      {!data ? (
        !error && <Loading />
      ) : data.jobs.length === 0 ? (
        <div className="card py-12 text-center">
          <Briefcase className="mx-auto size-8 text-slate-300" />
          <p className="mt-3 font-semibold text-ink-900">{narrowed ? "No jobs match these filters" : "No open jobs right now"}</p>
          <p className="mt-1 text-sm text-slate-500">
            {narrowed ? "Try a wider search, another source or older listings." : "New openings show up here and in your notifications. Meanwhile, keep building your profile."}
          </p>
        </div>
      ) : (
        <>
          {data.skillsKnown === 0 && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
              Add skills to <Link to="/app/resume" className="font-semibold underline">your resume</Link> so the match scores mean something.
            </p>
          )}
          <ul className="space-y-4">
            {data.jobs.map((j) => (
              <JobCard key={j.id} job={j} onApplied={() => load().then(onApplied)} />
            ))}
          </ul>
          {data.pages > 1 && (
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
        </>
      )}
    </div>
  );
}

function JobCard({ job, onApplied }) {
  const [open, setOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState(null);
  const [added, setAdded] = useState("");
  const { score, matched, missing } = job.match;

  const apply = async () => {
    setBusy("apply");
    setError(null);
    try {
      await post(`/jobs/${job.id}/apply`, { note });
      setApplying(false);
      onApplied();
    } catch (e) {
      setError({ text: e.message, resume: /resume/i.test(e.message) });
    } finally {
      setBusy("");
    }
  };
  const toRoadmap = async () => {
    setBusy("roadmap");
    setError(null);
    try {
      const r = await post(`/jobs/${job.id}/roadmap`, {});
      setAdded(`Added ${r.added.join(", ")} to your roadmap.`);
    } catch (e) {
      setError({ text: e.message });
    } finally {
      setBusy("");
    }
  };

  return (
    <li className="card space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-bold text-ink-900">{job.title}</h3>
          <p className="text-sm text-slate-600">{job.company}</p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            {job.location && (
              <span className="flex items-center gap-1">
                <MapPin className="size-3.5" /> {job.location}
              </span>
            )}
            {job.type && <span>{job.type}</span>}
            {job.pay && (
              <span className="flex items-center gap-1">
                <Wallet className="size-3.5" /> {job.pay}
              </span>
            )}
            <span>Posted {new Date(job.postedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
            <JobFacts job={job} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SourceBadge job={job} />
          <span className={`chip px-3 py-1 text-xs ${matchTone(score)}`} title="Skills count most, then your employability index and target role">
            {score}% match
          </span>
        </div>
      </div>

      {job.skills.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Skills">
          {matched.map((s) => (
            <span key={s} className="chip gap-1 bg-emerald-50 text-emerald-700">
              <Check className="size-3" /> {s}
            </span>
          ))}
          {missing.map((s) => (
            <span key={s} className="chip bg-slate-100 text-slate-600" title="Not on your profile yet">
              {s}
            </span>
          ))}
        </div>
      )}

      {job.description && (
        <div className="text-sm text-slate-600">
          <p className={open ? "whitespace-pre-line" : "line-clamp-2"}>{job.description}</p>
          {job.description.length > 140 && (
            <button className="mt-1 flex items-center gap-1 text-xs font-semibold text-ink-600" onClick={() => setOpen(!open)}>
              {open ? "Show less" : "Read more"} <ChevronDown className={`size-3.5 transition ${open ? "rotate-180" : ""}`} />
            </button>
          )}
        </div>
      )}

      {applying && !job.applied && (
        <label className="block">
          <span className="label">A note for the recruiter (optional)</span>
          <textarea className="input min-h-20" maxLength={1000} placeholder="Why this role? Mention a project that fits." value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      )}
      {error && (
        <ErrorNote
          error={
            <>
              {error.text}
              {error.resume && (
                <>
                  {" "}
                  <Link to="/app/resume" className="font-semibold underline">
                    Open ATS Resume
                  </Link>
                </>
              )}
            </>
          }
        />
      )}
      {added && <p className="text-sm text-emerald-700">{added}</p>}

      <div className="flex flex-wrap gap-2">
        {job.url ? (
          <ViewListing job={job} />
        ) : job.applied ? (
          <span className="chip gap-1 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            <Check className="size-4" /> Applied
          </span>
        ) : applying ? (
          <>
            <LoadingButton loading={busy === "apply"} loadingText="Sending..." className="btn-accent" onClick={apply}>
              <Send className="size-4" /> Send application
            </LoadingButton>
            <button className="btn-ghost" onClick={() => setApplying(false)}>
              Cancel
            </button>
          </>
        ) : (
          <button className="btn-accent" onClick={() => setApplying(true)}>
            Apply
          </button>
        )}
        {missing.length > 0 && !added && (
          <LoadingButton loading={busy === "roadmap"} loadingText="Adding..." className="btn-ghost" onClick={toRoadmap}>
            <Plus className="size-4" /> Add {missing.length === 1 ? missing[0] : `${missing.length} missing skills`} to my roadmap
          </LoadingButton>
        )}
      </div>
    </li>
  );
}

function Applications({ apps, onChange, onBrowse }) {
  const [error, setError] = useState("");
  if (!apps) return <Loading />;
  if (!apps.length)
    return (
      <div className="card py-12 text-center">
        <Send className="mx-auto size-8 text-slate-300" />
        <p className="mt-3 font-semibold text-ink-900">No applications yet</p>
        <p className="mt-1 text-sm text-slate-500">When you apply, you can follow each one here: shortlisted, interview, offer.</p>
        <button className="btn-accent mt-4" onClick={onBrowse}>
          Browse open jobs
        </button>
      </div>
    );

  const withdraw = async (a) => {
    if (!window.confirm(`Withdraw your application to ${a.title}? The recruiter won't see your profile through it any more.`)) return;
    try {
      await api(`/jobs/${a.jobId}/apply`, { method: "DELETE" });
      onChange();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="space-y-4">
      <ErrorNote error={error} />
      <ul className="space-y-4">
        {apps.map((a) => {
          const reached = STAGES.findIndex(([s]) => s === a.stage);
          const closed = a.stage === "rejected";
          return (
            <li key={a.jobId} className="card space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-ink-900">{a.title}</h3>
                  <p className="text-sm text-slate-600">
                    {a.company}
                    {a.location && <span className="text-slate-400"> · {a.location}</span>}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">Applied {new Date(a.appliedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</p>
                </div>
                <div className="flex items-center gap-2">
                  {a.closed && <span className="chip bg-slate-100 text-slate-600">Job closed</span>}
                  {!closed && a.stage !== "hired" && (
                    <button className="btn-ghost py-1.5 text-xs" onClick={() => withdraw(a)}>
                      Withdraw
                    </button>
                  )}
                </div>
              </div>
              {closed ? (
                <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">The recruiter has moved on with other candidates. Keep practising; new openings will show up here.</p>
              ) : (
                <ol className="grid grid-cols-4 gap-2" aria-label="Application progress">
                  {STAGES.map(([s, label], i) => (
                    <li key={s} aria-current={i === reached ? "step" : undefined}>
                      <div className={`h-1.5 rounded-full ${i <= reached ? "bg-emerald-500" : "bg-slate-200"}`} />
                      <span className={`mt-1.5 block text-xs ${i === reached ? "font-semibold text-ink-900" : i < reached ? "text-emerald-700" : "text-slate-400"}`}>{label}</span>
                    </li>
                  ))}
                </ol>
              )}
              {a.interviewAt && (
                <p className="flex items-center gap-1.5 text-sm font-medium text-aqua-800">
                  <CalendarClock className="size-4" /> Interview {fmtWhen(a.interviewAt)}
                  {a.interviewMode && ` · ${a.interviewMode}`}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
