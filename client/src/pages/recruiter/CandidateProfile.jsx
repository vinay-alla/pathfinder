import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, BadgeCheck, CalendarClock, Check, ExternalLink, Mail, UserCheck, UserX } from "lucide-react";
import { api } from "../../lib/api.js";
import { LinkedProfiles } from "../../components/profileStats.jsx";
import { ErrorNote, LoadingButton, ProgressBar, Ring } from "../../components/ui.jsx";
import Spinner from "../../components/Spinner.jsx";
import ResumePreview from "../portal/resume/ResumePreview.jsx";
import { Avatar, ScheduleModal, StatusBadge } from "./shared.jsx";
import { STATUS_META, fmtDate, updateStatus } from "./status.js";

export default function CandidateProfile() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [notes, setNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesSaved, setNotesSaved] = useState(false);
  const [scheduling, setScheduling] = useState(false);

  const load = useCallback(
    () =>
      api(`/recruiter/candidates/${id}`)
        .then((d) => {
          setData(d);
          setNotes(d.pipeline.notes || "");
        })
        .catch((e) => setError(e.message)),
    [id]
  );
  useEffect(() => {
    load();
  }, [load]);

  if (!data) return error ? <ErrorNote error={error} /> : <div className="grid h-64 place-items-center"><Spinner /></div>;

  const c = data.candidate;
  const p = data.pipeline;
  const act = async (status) => {
    setError("");
    try {
      await updateStatus(c.id, { status });
      await load();
    } catch (e) {
      setError(e.message);
    }
  };
  const saveNotes = async () => {
    setSavingNotes(true);
    setError("");
    try {
      await updateStatus(c.id, { notes });
      setNotesSaved(true);
      setTimeout(() => setNotesSaved(false), 1500);
    } catch (e) {
      setError(e.message);
    } finally {
      setSavingNotes(false);
    }
  };

  const metrics = [
    ["ATS Resume", c.metrics.resumeScore, "bg-ink-600"],
    ["Coding", c.metrics.codingScore, "bg-ink-600"],
    ["Assessments", c.metrics.assessmentScore, "bg-ink-600"],
    ["Mock Interviews", c.metrics.interviewReadiness, "bg-ink-600"],
    ["Communication", c.metrics.communicationScore, "bg-ink-600"],
    ["Portfolio", c.metrics.portfolioScore, "bg-ink-600"],
    ["Skill Readiness", c.metrics.skillReadiness, "bg-ink-600"],
    ["Roadmap", c.metrics.roadmapProgress, "bg-ink-600"],
  ];

  return (
    <div className="space-y-6">
      <Link to="/app" className="btn-ghost w-fit">
        <ArrowLeft className="size-4" /> Back to candidates
      </Link>
      <ErrorNote error={error} />

      {data.applications?.length > 0 && (
        <div className="card space-y-2 border-emerald-200 bg-emerald-50/60">
          <h2 className="text-sm font-bold text-emerald-900">Applied to your jobs</h2>
          {data.applications.map((a) => (
            <div key={a.title + a.at} className="text-sm text-emerald-900">
              <b>{a.title}</b> <span className="text-xs text-emerald-700">· {new Date(a.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
              {a.note && <p className="mt-0.5 text-slate-700">“{a.note}”</p>}
            </div>
          ))}
        </div>
      )}

      <div className="card flex flex-wrap items-center gap-5">
        <Avatar name={c.name} size="size-16 text-xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-extrabold text-ink-900">{c.name}</h1>
            <StatusBadge status={p.status} />
          </div>
          <div className="text-sm text-ink-600">{c.targetRole}</div>
          <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-500">
            <span>{c.college}</span>
            <a href={`mailto:${c.email}`} className="flex items-center gap-1 hover:text-ink-600">
              <Mail className="size-3.5" /> {c.email}
            </a>
            {c.lastActive && <span>Last active {c.lastActive}</span>}
          </div>
          {p.status === "interview" && p.interviewAt && (
            <div className="mt-2 flex items-center gap-1 text-sm text-ink-600">
              <CalendarClock className="size-4" /> Interview {fmtDate(p.interviewAt)} · {p.interviewMode}
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn bg-emerald-700 text-white hover:bg-emerald-800" disabled={p.status === "shortlisted"} onClick={() => act("shortlisted")}>
            <UserCheck className="size-4" /> Shortlist
          </button>
          <button className="btn bg-ink-600 text-white hover:bg-ink-700" onClick={() => setScheduling(true)}>
            <CalendarClock className="size-4" /> {p.status === "interview" ? "Reschedule" : "Schedule"}
          </button>
          <button className="btn bg-ink-600 text-white hover:bg-ink-700" disabled={p.status === "hired"} onClick={() => act("hired")}>
            <Check className="size-4" /> Mark hired
          </button>
          <button className="btn border border-red-200 bg-red-50 text-red-700 hover:bg-red-100" disabled={p.status === "rejected"} onClick={() => act("rejected")}>
            <UserX className="size-4" /> Reject
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <div className="card flex flex-col items-center text-center">
            <span className="label">Employability index</span>
            <Ring value={c.employability} size={140} label="/ 100" />
            <p className="mt-2 text-xs text-slate-500">{c.solved} coding problems solved</p>
          </div>
          <div className="card space-y-3">
            <h3 className="font-bold text-ink-900">Scores</h3>
            {metrics.map(([l, v, color]) => (
              <div key={l}>
                <div className="mb-1 flex justify-between text-sm">
                  <span>{l}</span>
                  <span className="font-semibold text-ink-900">{v}%</span>
                </div>
                <ProgressBar value={v} color={color} />
              </div>
            ))}
          </div>
          <div className="card">
            <h3 className="mb-3 font-bold text-ink-900">Skills</h3>
            <div className="flex flex-wrap gap-1.5">
              {c.skills.length ? c.skills.map((s) => <span key={s} className="chip bg-ink-50 text-ink-700">{s}</span>) : <span className="text-xs text-slate-500">No skills listed</span>}
            </div>
            {c.skillGap?.missingSkills?.length > 0 && (
              <>
                <div className="label mt-4 text-red-500!">Gaps flagged by Pathfinder AI</div>
                <div className="flex flex-wrap gap-1.5">
                  {c.skillGap.missingSkills.map((m) => (
                    <span key={m.skill} className="chip bg-red-50 text-red-700">
                      {m.skill}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
          <div className="card space-y-3">
            <h3 className="font-bold text-ink-900">Private notes</h3>
            <textarea className="input h-28 resize-y" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Only you can see these notes." />
            <LoadingButton loading={savingNotes} loadingText="Saving..." className="btn-ghost w-full" onClick={saveNotes}>
              {notesSaved ? (
                <>
                  <Check className="size-4 text-emerald-700" /> Saved
                </>
              ) : (
                "Save notes"
              )}
            </LoadingButton>
          </div>
          {p.history?.length > 0 && (
            <div className="card">
              <h3 className="mb-3 font-bold text-ink-900">Pipeline history</h3>
              <ol className="space-y-2 border-l-2 border-slate-100 pl-4">
                {p.history.map((h, i) => (
                  <li key={i} className="relative text-sm">
                    <span className={`absolute top-1.5 -left-[21px] size-2.5 rounded-full ${STATUS_META[h.status]?.bar || "bg-slate-400"}`} />
                    <b>{STATUS_META[h.status]?.label || h.status}</b> <span className="text-xs text-slate-500">{fmtDate(h.at)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        <div className="space-y-6 lg:col-span-2">
          <div className="card p-0">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
              <h3 className="font-bold text-ink-900">Resume</h3>
              {c.ats && <span className="chip bg-ink-50 text-ink-700">ATS {c.ats.score} · {c.ats.role}</span>}
            </div>
            {c.resume ? <ResumePreview resume={c.resume} /> : <p className="p-10 text-center text-sm text-slate-500">This candidate hasn't built a resume yet.</p>}
          </div>
          <VaultCard vault={c.vault} />
          <LinkedProfiles profiles={c.profiles} />
          {c.recent.length > 0 && (
            <div className="card">
              <h3 className="mb-3 font-bold text-ink-900">Recent Pathfinder activity</h3>
              <ul className="divide-y divide-slate-100">
                {c.recent.map((a, i) => (
                  <li key={i} className="flex items-center justify-between py-2.5 text-sm">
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
      </div>

      {scheduling && (
        <ScheduleModal
          candidate={{ ...c, notes }}
          onClose={() => setScheduling(false)}
          onDone={() => {
            setScheduling(false);
            load();
          }}
        />
      )}
    </div>
  );
}

// Skill Vault grouped by project: what each project proves, with links to the actual work
function VaultCard({ vault = [] }) {
  const byProject = {};
  for (const e of vault) (byProject[e.projectTitle] ??= { ...e, skills: [] }).skills.push(e.skill);
  const projects = Object.values(byProject).sort((a, b) => (b.status === "verified") - (a.status === "verified"));
  return (
    <div className="card">
      <h3 className="mb-1 flex items-center gap-2 font-bold text-ink-900">
        <BadgeCheck className="size-5 text-emerald-700" /> Skill Vault
      </h3>
      <p className="mb-3 text-xs text-slate-500">Skills backed by Pathfinder projects with milestone checklists. Repository links are submitted by the student.</p>
      {projects.length === 0 ? (
        <p className="text-sm text-slate-500">No project evidence yet.</p>
      ) : (
        <div className="space-y-3">
          {projects.map((p) => (
            <div key={p.projectTitle} className="rounded-xl border border-ink-950/10 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-ink-900">{p.projectTitle}</span>
                <span className={`chip ${p.status === "verified" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                  {p.status === "verified" ? "Repository checked" : "Not verified"} · {p.milestonesDone}/{p.milestonesTotal} milestones
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {p.skills.map((s) => (
                  <span key={s} className="chip bg-slate-100 text-slate-600">
                    {s}
                  </span>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap gap-4 text-xs">
                {p.repoUrl && (
                  <a href={p.repoUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-ink-600 hover:underline">
                    <ExternalLink className="size-3.5" /> Repository
                  </a>
                )}
                {p.demoUrl && (
                  <a href={p.demoUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-ink-600 hover:underline">
                    <ExternalLink className="size-3.5" /> Live demo
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
