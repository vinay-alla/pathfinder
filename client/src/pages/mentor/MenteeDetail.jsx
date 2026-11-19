import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, CalendarClock, ExternalLink, FileText, FolderGit2, Mail, MessageSquarePlus, Mic, Plus, Target, Trash2, UserMinus, X } from "lucide-react";
import { api, post } from "../../lib/api.js";
import { ErrorNote, LoadingButton, Ring } from "../../components/ui.jsx";
import Modal from "../../components/Modal.jsx";
import { Loading, MetricBars, RiskChips, RoadmapStages } from "../../components/progress.jsx";
import ResumePreview from "../portal/resume/ResumePreview.jsx";
import { Avatar } from "../recruiter/shared.jsx";
import { TARGET_LABEL, fmtDay } from "../../lib/progress.js";

const KIND_LABEL = { speech: "Speech", gd: "Group discussion", interview: "Mock interview" };

export default function MenteeDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [feedbackFor, setFeedbackFor] = useState(null); // { target, refId, refTitle }
  const [goalOpen, setGoalOpen] = useState(false);
  const [ending, setEnding] = useState(false);
  const [showResume, setShowResume] = useState(false);

  const load = useCallback(() => api(`/mentor/mentees/${id}`).then(setD).catch((e) => setError(e.message)), [id]);
  useEffect(() => {
    load();
  }, [load]);

  if (!d) return error ? <ErrorNote error={error} /> : <Loading />;
  const m = d.mentee;

  const toggleGoal = async (g) => {
    await api(`/mentor/goals/${g._id}`, { method: "PATCH", body: { done: !g.done } }).catch((e) => setError(e.message));
    load();
  };
  const removeGoal = async (g) => {
    if (!confirm(`Delete the goal "${g.title}"?`)) return;
    await api(`/mentor/goals/${g._id}`, { method: "DELETE" }).catch((e) => setError(e.message));
    load();
  };
  const removeFeedback = async (f) => {
    if (!confirm("Delete this feedback? The student will no longer see it.")) return;
    await api(`/mentor/feedback/${f._id}`, { method: "DELETE" }).catch((e) => setError(e.message));
    load();
  };

  const feedbackButton = (target, refId = "", refTitle = "") => (
    <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setFeedbackFor({ target, refId, refTitle })} aria-label={`Give feedback on ${refTitle || TARGET_LABEL[target]}`}>
      <MessageSquarePlus className="size-3.5" /> Feedback
    </button>
  );

  return (
    <div className="space-y-6">
      <Link to="/app" className="btn-ghost w-fit">
        <ArrowLeft className="size-4" /> Back to mentees
      </Link>
      <ErrorNote error={error} />

      <div className="card flex flex-wrap items-center gap-5">
        <Avatar name={m.name} size="size-16 text-xl" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold text-aubergine-900">{m.name}</h1>
          <div className="text-sm text-aubergine-600">
            {m.targetRole} · <span className="capitalize">{m.level}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-500">
            <a href={`mailto:${m.email}`} className="flex items-center gap-1 hover:text-aubergine-600">
              <Mail className="size-3.5" /> {m.email}
            </a>
            <span>{m.lastActive ? `Last active ${m.lastActive}` : "Never active"}</span>
          </div>
          <div className="mt-2">
            <RiskChips risks={m.risks} max={4} />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn-accent" onClick={() => setGoalOpen(true)}>
            <Target className="size-4" /> Set a goal
          </button>
          <button className="btn-primary" onClick={() => setFeedbackFor({ target: "general", refId: "", refTitle: "" })}>
            <MessageSquarePlus className="size-4" /> Write feedback
          </button>
          <button className="btn border border-red-200 bg-red-50 text-red-600 hover:bg-red-100" onClick={() => setEnding(true)} aria-label="End mentorship">
            <UserMinus className="size-4" />
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <div className="card flex flex-col items-center text-center">
            <span className="label">Employability index</span>
            <Ring value={m.employability} size={140} label="/ 100" />
          </div>
          <div className="card">
            <h3 className="mb-3 font-bold text-aubergine-900">Module scores</h3>
            <MetricBars metrics={m.metrics} />
          </div>
          <div className="card">
            <h3 className="mb-3 font-bold text-aubergine-900">Roadmap</h3>
            <RoadmapStages stages={m.roadmap} />
          </div>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <div className="card">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="flex items-center gap-2 font-bold text-aubergine-900">
                <Target className="size-4 text-aubergine-600" /> Goals
              </h3>
              <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setGoalOpen(true)}>
                <Plus className="size-3.5" /> Add goal
              </button>
            </div>
            {d.goals.length === 0 ? (
              <p className="text-sm text-slate-500">No goals yet. Set one with a due date to keep momentum.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {d.goals.map((g) => {
                  const late = !g.done && g.dueAt && new Date(g.dueAt) < new Date();
                  return (
                    <li key={g._id} className="flex items-start gap-3 py-3">
                      <input type="checkbox" className="mt-1 size-4 accent-aubergine-600" checked={g.done} onChange={() => toggleGoal(g)} aria-label={`Mark "${g.title}" ${g.done ? "not done" : "done"}`} />
                      <div className="min-w-0 flex-1 text-sm">
                        <div className={`font-semibold ${g.done ? "text-slate-500 line-through" : "text-aubergine-950"}`}>{g.title}</div>
                        {g.detail && <p className="text-xs text-slate-500">{g.detail}</p>}
                        <div className={`mt-0.5 flex items-center gap-1 text-xs ${late ? "font-semibold text-red-600" : "text-slate-500"}`}>
                          <CalendarClock className="size-3" />
                          {g.done ? `Done ${fmtDay(g.doneAt)}` : g.dueAt ? `${late ? "Overdue since" : "Due"} ${fmtDay(g.dueAt)}` : "No due date"}
                        </div>
                      </div>
                      <button className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600" onClick={() => removeGoal(g)} aria-label={`Delete goal ${g.title}`}>
                        <Trash2 className="size-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="card">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-2 font-bold text-aubergine-900">
                <FileText className="size-4 text-aubergine-600" /> Resume
              </h3>
              <div className="flex items-center gap-2">
                {m.ats && <span className="chip bg-aubergine-50 text-aubergine-700">ATS {m.ats.score} · {m.ats.role}</span>}
                {m.resume && feedbackButton("resume", "", m.ats ? `ATS ${m.ats.score}` : "")}
              </div>
            </div>
            {m.resume ? (
              <>
                <button className="text-sm font-semibold text-aubergine-600 hover:text-aubergine-900" onClick={() => setShowResume((v) => !v)} aria-expanded={showResume}>
                  {showResume ? "Hide resume" : "Show resume"}
                </button>
                {showResume && (
                  <div className="mt-3 overflow-hidden rounded-2xl border border-slate-100">
                    <ResumePreview resume={m.resume} />
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-500">No resume yet.</p>
            )}
          </div>

          <div className="card">
            <h3 className="mb-3 flex items-center gap-2 font-bold text-aubergine-900">
              <FolderGit2 className="size-4 text-aubergine-600" /> Projects
            </h3>
            {m.projects.length === 0 ? (
              <p className="text-sm text-slate-500">No projects started yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {m.projects.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-aubergine-950">{p.title}</div>
                      <div className="flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                        <span className={p.status === "completed" ? "font-semibold text-emerald-700" : ""}>{p.status === "completed" ? "Completed" : "In progress"}</span>
                        <span>
                          {p.milestonesDone}/{p.milestonesTotal} milestones
                        </span>
                        {p.repoUrl && (
                          <a href={p.repoUrl} target="_blank" rel="noreferrer" className="flex items-center gap-0.5 hover:text-aubergine-600">
                            Repo <ExternalLink className="size-3" />
                          </a>
                        )}
                        {p.demoUrl && (
                          <a href={p.demoUrl} target="_blank" rel="noreferrer" className="flex items-center gap-0.5 hover:text-aubergine-600">
                            Demo <ExternalLink className="size-3" />
                          </a>
                        )}
                      </div>
                    </div>
                    {feedbackButton("project", p.id, p.title)}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card">
            <h3 className="mb-3 flex items-center gap-2 font-bold text-aubergine-900">
              <Mic className="size-4 text-aubergine-600" /> Speaking practice
            </h3>
            {m.speech.length === 0 ? (
              <p className="text-sm text-slate-500">No speech, group discussion or mock interview sessions yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {m.speech.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-aubergine-950">{s.title}</div>
                      <div className="text-xs text-slate-500">
                        {KIND_LABEL[s.kind]} · {fmtDay(s.at)}
                        {s.wpm ? ` · ${s.wpm} wpm` : ""}
                      </div>
                    </div>
                    <span className="text-lg font-extrabold text-aubergine-900">{s.score ?? "–"}</span>
                    {feedbackButton("speech", s.id, s.title)}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card">
            <h3 className="mb-3 flex items-center gap-2 font-bold text-aubergine-900">
              <MessageSquarePlus className="size-4 text-aubergine-600" /> Feedback you've given
            </h3>
            {d.feedback.length === 0 ? (
              <p className="text-sm text-slate-500">Nothing yet. Your mentee sees every note you write here.</p>
            ) : (
              <ul className="space-y-3">
                {d.feedback.map((f) => (
                  <li key={f._id} className="rounded-2xl border border-aubergine-950/10 bg-white/50 p-3 text-sm">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="chip bg-aubergine-50 text-aubergine-700">{TARGET_LABEL[f.target]}</span>
                        {f.refTitle && <span className="text-xs font-medium text-slate-600">{f.refTitle}</span>}
                      </span>
                      <span className="flex items-center gap-1 text-xs text-slate-500">
                        {fmtDay(f.createdAt)}
                        <button className="rounded p-1 hover:bg-red-50 hover:text-red-600" onClick={() => removeFeedback(f)} aria-label="Delete feedback">
                          <Trash2 className="size-3.5" />
                        </button>
                      </span>
                    </div>
                    <p className="whitespace-pre-line text-slate-700">{f.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      {feedbackFor && <FeedbackModal mentee={m} about={feedbackFor} onClose={() => setFeedbackFor(null)} onDone={() => (setFeedbackFor(null), load())} />}
      {goalOpen && <GoalModal mentee={m} onClose={() => setGoalOpen(false)} onDone={() => (setGoalOpen(false), load())} />}
      {ending && <EndMentorship mentee={m} onClose={() => setEnding(false)} onDone={() => navigate("/app")} />}
    </div>
  );
}

function ModalHeader({ icon: Icon, title, onClose }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="flex items-center gap-2 font-bold text-aubergine-900">
        <Icon className="size-5 text-aubergine-600" /> {title}
      </h2>
      <button onClick={onClose} className="rounded-lg p-1 hover:bg-aubergine-50" aria-label="Close">
        <X className="size-4" />
      </button>
    </div>
  );
}

function FeedbackModal({ mentee, about, onClose, onDone }) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await post(`/mentor/mentees/${mentee.id}/feedback`, { ...about, body });
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Modal label={`Feedback for ${mentee.name}`} onClose={onClose} className="glass-strong w-full max-w-lg space-y-4 rounded-[2rem] p-6">
      <ModalHeader icon={MessageSquarePlus} title="Write feedback" onClose={onClose} />
      <p className="text-sm text-slate-500">
        For <b className="text-aubergine-900">{mentee.name}</b> · {TARGET_LABEL[about.target]}
        {about.refTitle && ` · ${about.refTitle}`}
      </p>
      <label className="block">
        <span className="label">Feedback (the student sees this)</span>
        <textarea className="input h-36 resize-y" value={body} onChange={(e) => setBody(e.target.value)} maxLength={4000} placeholder="What's working, what to change next, and why." />
      </label>
      <ErrorNote error={error} />
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <LoadingButton loading={busy} loadingText="Sending..." className="btn-accent" disabled={!body.trim()} onClick={save}>
          Send feedback
        </LoadingButton>
      </div>
    </Modal>
  );
}

function GoalModal({ mentee, onClose, onDone }) {
  const [form, setForm] = useState({ title: "", detail: "", dueAt: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const save = async () => {
    setBusy(true);
    setError("");
    try {
      // A date input gives YYYY-MM-DD; treat it as the end of that day locally
      const dueAt = form.dueAt ? new Date(`${form.dueAt}T23:59:00`).toISOString() : null;
      await post(`/mentor/mentees/${mentee.id}/goals`, { ...form, dueAt });
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Modal label={`New goal for ${mentee.name}`} onClose={onClose} className="glass-strong w-full max-w-md space-y-4 rounded-[2rem] p-6">
      <ModalHeader icon={Target} title="Set a goal" onClose={onClose} />
      <label className="block">
        <span className="label">Goal</span>
        <input className="input" value={form.title} maxLength={120} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Finish two mock interviews" />
      </label>
      <label className="block">
        <span className="label">Details (optional)</span>
        <textarea className="input h-20 resize-none" value={form.detail} maxLength={1000} onChange={(e) => setForm({ ...form, detail: e.target.value })} />
      </label>
      <label className="block">
        <span className="label">Due date (optional)</span>
        <input type="date" className="input" value={form.dueAt} onChange={(e) => setForm({ ...form, dueAt: e.target.value })} />
      </label>
      <ErrorNote error={error} />
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <LoadingButton loading={busy} loadingText="Saving..." className="btn-accent" disabled={!form.title.trim()} onClick={save}>
          Save goal
        </LoadingButton>
      </div>
    </Modal>
  );
}

function EndMentorship({ mentee, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const end = async () => {
    setBusy(true);
    await api(`/mentor/mentees/${mentee.id}`, { method: "DELETE" }).catch(() => {});
    onDone();
  };
  return (
    <Modal label={`End mentorship with ${mentee.name}`} onClose={onClose} className="glass-strong w-full max-w-md space-y-4 rounded-[2rem] p-6">
      <ModalHeader icon={UserMinus} title="End mentorship?" onClose={onClose} />
      <p className="text-sm text-slate-600">
        You'll lose access to <b className="text-aubergine-950">{mentee.name}</b>'s progress. Goals and feedback you've already given stay with the student.
      </p>
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <LoadingButton loading={busy} loadingText="Ending..." className="btn bg-red-600 text-white hover:bg-red-700" onClick={end}>
          End mentorship
        </LoadingButton>
      </div>
    </Modal>
  );
}
