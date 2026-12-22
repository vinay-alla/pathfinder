import { useCallback, useEffect, useState } from "react";
import { useLive } from "../../lib/realtime.js";
import { Link } from "react-router-dom";
import { BadgeCheck, Briefcase, CalendarClock, Eye, Filter, Lock, LockOpen, Plus, Search, Sparkles, Trash2, Trophy, UserCheck, UserX } from "lucide-react";
import { api, post } from "../../lib/api.js";
import { ROLES } from "../../lib/constants.js";
import { ProfileChips } from "../../components/profileStats.jsx";
import { ErrorNote, LoadingButton, PageHeader, Select } from "../../components/ui.jsx";
import Spinner from "../../components/Spinner.jsx";
import { Avatar, ScheduleModal, StatusBadge } from "./shared.jsx";
import { STATUS_META, fmtDate, updateStatus } from "./status.js";

const SORTS = [
  ["employability", "Overall Employability Match"],
  ["match", "Role Match (selected job)"],
  ["ats", "ATS Resume Score"],
  ["coding", "Coding Score"],
  ["communication", "Communication / Interview"],
];

export default function RecruiterDashboard() {
  const [jobs, setJobs] = useState([]);
  const [jobId, setJobId] = useState("");
  const [filters, setFilters] = useState({ q: "", status: "", college: "", skill: "", sort: "employability", applied: "" });
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [scheduling, setScheduling] = useState(null);
  const [showJobForm, setShowJobForm] = useState(false);
  const [page, setPage] = useState(1);

  useEffect(() => {
    api("/recruiter/jobs").then((d) => setJobs(d.jobs)).catch((e) => setError(e.message));
  }, []);

  const load = useCallback(() => {
    const params = new URLSearchParams({ ...filters, page, ...(jobId ? { jobId } : {}) });
    return api(`/recruiter/candidates?${params}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [filters, jobId, page]);

  // Debounce so typing in search/skill doesn't fire a request per key
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);
  useLive("pipeline", load);

  const set = (k) => (v) => {
    setPage(1);
    setFilters((f) => ({ ...f, [k]: v }));
  };
  const act = async (c, status) => {
    setError("");
    try {
      await updateStatus(c.id, { status });
      await load();
    } catch (e) {
      setError(e.message);
    }
  };
  const job = jobs.find((j) => j._id === jobId);

  return (
    <div className="space-y-6">
      <PageHeader
        tag="Recruiter"
        title="Recruiter Dashboard"
        subtitle="Students who chose to be visible or applied to your jobs, ranked by skills, resume, coding and interview practice."
        right={
          <button className="btn-primary" onClick={() => setShowJobForm((s) => !s)}>
            <Plus className="size-4" /> Post a job
          </button>
        }
      />

      {showJobForm && (
        <JobForm
          onCreated={(j) => {
            setJobs((js) => [j, ...js]);
            setPage(1);
            setJobId(j._id);
            setFilters((f) => ({ ...f, sort: "match" }));
            setShowJobForm(false);
          }}
        />
      )}

      {/* Jobs */}
      <div className="card">
        <div className="mb-3 flex items-center gap-2">
          <Briefcase className="size-5 text-ink-600" />
          <h2 className="font-bold text-ink-900">Open roles</h2>
        </div>
        {jobs.length === 0 ? (
          <p className="text-sm text-slate-500">Post a job to rank candidates by how well they match its required skills.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            <button onClick={() => {
                setPage(1);
                setJobId("");
              }} className={`rounded-xl border px-3 py-2 text-sm ${!jobId ? "border-ink-900 bg-ink-900 text-white" : "border-ink-950/10"}`}>
              All candidates
            </button>
            {jobs.map((j) => (
              <div key={j._id} className={`flex items-center rounded-xl border text-sm ${jobId === j._id ? "border-ink-900 bg-ink-900 text-white" : "border-ink-950/10"} ${j.closedAt ? "opacity-70" : ""}`}>
                <button
                  className="px-3 py-2"
                  onClick={() => {
                    setPage(1);
            setJobId(j._id);
                    setFilters((f) => ({ ...f, sort: "match" }));
                  }}
                >
                  {j.title}
                  <span className="ml-1.5 text-xs opacity-70">
                    {j.closedAt ? "closed" : `${j.applicants || 0} applicant${j.applicants === 1 ? "" : "s"}`}
                  </span>
                </button>
                <button
                  className="px-1 opacity-60 hover:opacity-100"
                  aria-label={`${j.closedAt ? "Reopen" : "Close"} ${j.title}`}
                  title={j.closedAt ? "Reopen: students can see and apply again" : "Close: hide from students, keep applicants"}
                  onClick={() =>
                    api(`/recruiter/jobs/${j._id}`, { method: "PATCH", body: { closed: !j.closedAt } })
                      .then(({ job: updated }) => setJobs((js) => js.map((x) => (x._id === j._id ? { ...x, closedAt: updated.closedAt } : x))))
                      .catch((e) => setError(e.message))
                  }
                >
                  {j.closedAt ? <LockOpen className="size-3.5" /> : <Lock className="size-3.5" />}
                </button>
                <button
                  className="pr-2 pl-1 opacity-60 hover:opacity-100"
                  aria-label={`Delete ${j.title}`}
                  onClick={async () => {
                    if (j.applicants && !window.confirm(`Delete "${j.title}"? Its ${j.applicants} application(s) will be removed too.`)) return;
                    await api(`/recruiter/jobs/${j._id}`, { method: "DELETE" }).catch((e) => setError(e.message));
                    setJobs((js) => js.filter((x) => x._id !== j._id));
                    if (jobId === j._id) setJobId("");
                  }}
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
        {job && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
            Required:
            {job.skills.map((s) => (
              <span key={s} className="chip bg-ink-50 text-ink-700">
                {s}
              </span>
            ))}
            {data?.recommended !== null && data?.recommended !== undefined && (
              <span className="ml-2 flex items-center gap-1 font-semibold text-ink-600">
                <Sparkles className="size-3.5" /> {data.recommended} AI-recommended candidates match this role
              </span>
            )}
          </div>
        )}
      </div>

      {/* Ranking */}
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-bold text-ink-900">
            <Filter className="size-5 text-ink-600" /> All Candidates & Smart Ranking
          </h2>
          <div className="flex items-center gap-2 text-sm">
            <Trophy className="size-4 text-amber-500" />
            <span className="text-slate-500">Rank by</span>
            <div className="w-60">
              <Select ariaLabel="Sort candidates by" value={filters.sort} onChange={set("sort")} options={SORTS} />
            </div>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative">
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
            <input className="input pl-9" placeholder="Search candidate name or role..." value={filters.q} onChange={(e) => set("q")(e.target.value)} />
          </label>
          <Select ariaLabel="Filter by status" value={filters.status} onChange={set("status")} options={[["", "All statuses"], ...Object.entries(STATUS_META).map(([k, m]) => [k, m.label])]} />
          <Select ariaLabel="Filter by college" value={filters.college} onChange={set("college")} options={[["", "All colleges"], ...(data?.colleges || [])]} />
          <input className="input" placeholder="Filter by skill (e.g. React, Python)" value={filters.skill} onChange={(e) => set("skill")(e.target.value)} />
        </div>
        <label className="flex w-fit items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" className="size-4 accent-ink-600" checked={!!filters.applied} onChange={(e) => set("applied")(e.target.checked ? "1" : "")} />
          Only students who applied{job ? ` to ${job.title}` : ""}
        </label>

        <ErrorNote error={error} />
        {!data ? (
          <div className="grid h-40 place-items-center">
            <Spinner />
          </div>
        ) : data.candidates.length === 0 ? (
          <p className="py-10 text-center text-sm text-slate-500">
            {filters.applied ? "Nobody has applied yet. Students see your open jobs on their Jobs page." : "No candidates match these filters."}
          </p>
        ) : (
          <>
            <p className="text-sm text-slate-500">
              {data.total} candidate{data.total === 1 ? "" : "s"}
            </p>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {data.candidates.map((c) => (
                <CandidateCard key={c.id} c={c} showMatch={!!job} onAct={act} onSchedule={() => setScheduling(c)} />
              ))}
            </div>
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

      {scheduling && (
        <ScheduleModal
          candidate={scheduling}
          onClose={() => setScheduling(null)}
          onDone={() => {
            setScheduling(null);
            load();
          }}
        />
      )}
    </div>
  );
}

function CandidateCard({ c, showMatch, onAct, onSchedule }) {
  const tiles = [
    [showMatch ? "Role match" : "Employ.", showMatch ? c.roleMatch : c.employability],
    ["ATS", c.metrics.resumeScore],
    ["Coding", c.metrics.codingScore],
    ["Comm", c.metrics.communicationScore],
  ];
  return (
    <div className={`glass relative rounded-3xl p-4 ${c.status === "rejected" ? "border-dashed" : ""}`}>
      <span className="chip absolute -top-2.5 left-4 gap-1 bg-amber-200 text-amber-900">
        <Trophy className="size-3" /> RANK #{c.rank}
      </span>
      <div className="mt-2 flex items-start gap-3">
        <Avatar name={c.name} />
        <div className="min-w-0 flex-1">
          <div className="truncate font-bold text-ink-900">{c.name}</div>
          <div className="truncate text-xs text-ink-600">{c.targetRole}</div>
          <div className="truncate text-[11px] text-slate-600">{c.college}</div>
        </div>
        <StatusBadge status={c.status} />
      </div>
      <div className="mt-3 flex flex-wrap gap-1">
        {c.skills.slice(0, 4).map((s) =>
          c.skillsVerified?.includes(s) ? (
            <span key={s} className="chip gap-1 bg-emerald-50 text-emerald-700" title="Proven by a completed project">
              <BadgeCheck className="size-3" /> {s}
            </span>
          ) : (
            <span key={s} className="chip bg-slate-100 text-slate-600">
              {s}
            </span>
          )
        )}
        {c.skills.length > 4 && <span className="chip text-slate-500">+{c.skills.length - 4}</span>}
      </div>
      <ProfileChips profiles={c.profiles} />
      <div className="mt-3 grid grid-cols-4 gap-1.5">
        {tiles.map(([l, v]) => (
          <div key={l} className="rounded-lg bg-white/50 py-2 text-center">
            <div className="text-[9px] font-semibold text-slate-500">{l}</div>
            <div className="text-sm font-bold text-ink-900">{v}%</div>
          </div>
        ))}
      </div>
      <p className="mt-3 truncate text-xs text-slate-500">
        <b>Top project:</b> {c.topProject || "None yet"}
      </p>
      {c.applications?.length > 0 && (
        <p className="mt-1 truncate text-xs text-emerald-700" title={c.applications[0].note}>
          <b>Applied:</b> {c.applications.map((a) => a.title).join(", ")}
        </p>
      )}
      {c.status === "interview" && c.interviewAt && (
        <p className="mt-1 flex items-center gap-1 text-xs text-ink-600">
          <CalendarClock className="size-3.5" /> {fmtDate(c.interviewAt)} · {c.interviewMode}
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Link to={`/app/candidates/${c.id}`} className="btn-ghost py-2 text-xs">
          <Eye className="size-3.5" /> View Profile
        </Link>
        <button className="btn bg-emerald-700 py-2 text-xs text-white hover:bg-emerald-800" disabled={c.status === "shortlisted"} onClick={() => onAct(c, "shortlisted")}>
          <UserCheck className="size-3.5" /> {c.status === "shortlisted" ? "Shortlisted" : "Shortlist"}
        </button>
        <button className="btn bg-ink-600 py-2 text-xs text-white hover:bg-ink-700" onClick={onSchedule}>
          <CalendarClock className="size-3.5" /> {c.status === "interview" ? "Reschedule" : "Schedule"}
        </button>
        <button className="btn border border-red-200 bg-red-50 py-2 text-xs text-red-700 hover:bg-red-100" disabled={c.status === "rejected"} onClick={() => onAct(c, "rejected")}>
          <UserX className="size-3.5" /> {c.status === "rejected" ? "Rejected" : "Reject"}
        </button>
      </div>
    </div>
  );
}

function JobForm({ onCreated }) {
  const [form, setForm] = useState({ title: "", role: ROLES[3], skills: "", location: "", type: "Full-time", pay: "", description: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const f = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      const { job } = await post("/recruiter/jobs", form);
      onCreated(job);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card space-y-4">
      <div>
        <h2 className="font-bold text-ink-900">Post a job</h2>
        <p className="text-xs text-slate-500">Students on Pathfinder can see it, check how well they fit and apply.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="label">Job title</span>
          <input className="input" placeholder="SDE-1, Full Stack" {...f("title")} />
        </label>
        <Select label="Pathfinder role" value={form.role} onChange={(v) => setForm({ ...form, role: v })} options={ROLES} />
        <label className="block">
          <span className="label">Required skills (comma separated)</span>
          <input className="input" placeholder="React, Node.js, MongoDB, AWS" {...f("skills")} />
        </label>
        <label className="block">
          <span className="label">Location</span>
          <input className="input" placeholder="Bengaluru / Remote" {...f("location")} />
        </label>
        <Select label="Type" value={form.type} onChange={(v) => setForm({ ...form, type: v })} options={["Full-time", "Internship", "Part-time"]} />
        <label className="block">
          <span className="label">Pay (optional)</span>
          <input className="input" placeholder="8-12 LPA / 30,000 a month" {...f("pay")} />
        </label>
        <label className="block sm:col-span-2">
          <span className="label">What the job involves</span>
          <textarea className="input min-h-24" placeholder="A few lines students will read before applying" {...f("description")} />
        </label>
      </div>
      <ErrorNote error={error} />
      <LoadingButton loading={busy} loadingText="Posting..." onClick={submit} disabled={!form.title.trim()}>
        Post job
      </LoadingButton>
    </div>
  );
}
