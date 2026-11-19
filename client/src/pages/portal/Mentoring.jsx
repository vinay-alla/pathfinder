import { useCallback, useEffect, useState } from "react";
import { Building2, CalendarClock, HeartHandshake, Link2, MessageSquareText, Send, Target, Trash2, Unlink } from "lucide-react";
import { api, post } from "../../lib/api.js";
import { TARGET_LABEL, fmtDay } from "../../lib/progress.js";
import { ErrorNote, LoadingButton, PageHeader } from "../../components/ui.jsx";
import { Loading } from "../../components/progress.jsx";

export default function Mentoring() {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const load = useCallback(() => api("/network").then(setD).catch((e) => setError(e.message)), []);
  useEffect(() => {
    load();
  }, [load]);

  if (!d) return error ? <ErrorNote error={error} /> : <Loading />;

  const openGoals = d.goals.filter((g) => !g.done);
  const doneGoals = d.goals.filter((g) => g.done);

  return (
    <div className="space-y-6">
      <PageHeader
        tag="Your network"
        title="Mentors & College"
        subtitle="Choose who can follow your progress: your college placement cell and the mentors you invite. Their goals and feedback show up here."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <CollegeCard data={d} onChange={load} />
        <MentorsCard mentors={d.mentors} onChange={load} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="card lg:col-span-2">
          <h2 className="mb-3 flex items-center gap-2 font-bold text-aubergine-900">
            <Target className="size-5 text-aubergine-600" /> Goals from your mentors
          </h2>
          {d.goals.length === 0 ? (
            <p className="text-sm text-slate-500">No goals yet. When a mentor sets one, it appears here with its due date.</p>
          ) : (
            <ul className="space-y-1">
              {[...openGoals, ...doneGoals].map((g) => (
                <GoalItem key={g.id} goal={g} onChange={load} />
              ))}
            </ul>
          )}
        </div>

        <div className="card lg:col-span-3">
          <h2 className="mb-3 flex items-center gap-2 font-bold text-aubergine-900">
            <MessageSquareText className="size-5 text-aubergine-600" /> Feedback
          </h2>
          {d.feedback.length === 0 ? (
            <p className="text-sm text-slate-500">Your mentors' notes on your resume, projects and speaking practice will appear here.</p>
          ) : (
            <ul className="space-y-3">
              {d.feedback.map((f) => (
                <li key={f.id} className="rounded-2xl border border-aubergine-950/10 bg-white/50 p-4 text-sm">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <b className="text-aubergine-950">{f.mentor}</b>
                      <span className="chip bg-aubergine-50 text-aubergine-700">{TARGET_LABEL[f.target]}</span>
                      {f.refTitle && <span className="text-xs text-slate-500">{f.refTitle}</span>}
                    </span>
                    <span className="text-xs text-slate-500">{fmtDay(f.at)}</span>
                  </div>
                  <p className="whitespace-pre-line text-slate-700">{f.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function GoalItem({ goal: g, onChange }) {
  const [busy, setBusy] = useState(false);
  const late = !g.done && g.dueAt && new Date(g.dueAt) < new Date();
  const toggle = async () => {
    setBusy(true);
    await api(`/network/goals/${g.id}`, { method: "PATCH", body: { done: !g.done } }).catch(() => {});
    await onChange();
    setBusy(false);
  };
  return (
    <li className="flex items-start gap-3 rounded-xl p-2 hover:bg-white/60">
      <input type="checkbox" className="mt-1 size-4 accent-aubergine-600" checked={g.done} disabled={busy} onChange={toggle} aria-label={`Mark "${g.title}" ${g.done ? "not done" : "done"}`} />
      <div className="min-w-0 flex-1 text-sm">
        <div className={`font-semibold ${g.done ? "text-slate-500 line-through" : "text-aubergine-950"}`}>{g.title}</div>
        {g.detail && <p className="text-xs text-slate-500">{g.detail}</p>}
        <div className={`mt-0.5 flex items-center gap-1 text-xs ${late ? "font-semibold text-red-600" : "text-slate-500"}`}>
          <CalendarClock className="size-3" />
          {g.done ? `Done ${fmtDay(g.doneAt)}` : g.dueAt ? `${late ? "Overdue since" : "Due"} ${fmtDay(g.dueAt)}` : "No due date"} · from {g.mentor}
        </div>
      </div>
    </li>
  );
}

function CollegeCard({ data, onChange }) {
  const [collegeId, setCollegeId] = useState(data.suggestedCollegeId || "");
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async (id) => {
    setBusy(true);
    setError("");
    try {
      await api("/network/college", { method: "PUT", body: { collegeId: id } });
      setAgree(false);
      await onChange();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const suggested = data.colleges.find((c) => c.id === data.suggestedCollegeId);

  return (
    <div className="card space-y-4">
      <h2 className="flex items-center gap-2 font-bold text-aubergine-900">
        <Building2 className="size-5 text-aubergine-600" /> College placement cell
      </h2>
      {data.college ? (
        <>
          <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
            <Link2 className="size-5 shrink-0 text-emerald-700" />
            <div className="min-w-0 flex-1 text-sm">
              <div className="font-semibold text-aubergine-950">{data.college.name}</div>
              <div className="text-xs text-emerald-700">Sharing your progress since {fmtDay(data.college.linkedAt)}</div>
            </div>
          </div>
          <p className="text-xs text-slate-500">
            Your placement cell sees your scores, roadmap progress, recent activity and recruiter outcomes (company and stage). It never sees recruiters' private notes or
            your resume text.
          </p>
          <LoadingButton loading={busy} loadingText="Unlinking..." className="btn-ghost" onClick={() => save(null)}>
            <Unlink className="size-4" /> Stop sharing with {data.college.name}
          </LoadingButton>
        </>
      ) : data.colleges.length === 0 ? (
        <p className="text-sm text-slate-500">No college placement cells are on Pathfinder yet. Ask your placement office to sign up; once verified, you can link to them here.</p>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            Link your profile to your college so its placement cell can track your readiness and help you get placed. Nothing is shared until you confirm.
          </p>
          <label className="block">
            <span className="label">Your college</span>
            <select className="input" value={collegeId} onChange={(e) => setCollegeId(e.target.value)}>
              <option value="">Choose your college…</option>
              {data.colleges.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          {suggested && <p className="text-xs text-aubergine-600">Suggested because your resume lists “{data.resumeSchool}”.</p>}
          <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-600">
            <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-aubergine-600" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
            <span>I study at this college and agree to share my Pathfinder scores, progress and placement outcomes with its placement cell. I can stop sharing at any time.</span>
          </label>
          <LoadingButton loading={busy} loadingText="Linking..." disabled={!collegeId || !agree} onClick={() => save(collegeId)}>
            <Link2 className="size-4" /> Link my profile
          </LoadingButton>
        </>
      )}
      <ErrorNote error={error} />
    </div>
  );
}

function MentorsCard({ mentors, onChange }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  const invite = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    setSent(false);
    try {
      await post("/network/mentors", { email });
      setEmail("");
      setSent(true);
      await onChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  const remove = async (m) => {
    const msg = m.status === "pending" ? `Cancel your invitation to ${m.mentor.name}?` : `End your mentorship with ${m.mentor.name}? They'll lose access to your progress.`;
    if (!confirm(msg)) return;
    await api(`/network/mentors/${m.id}`, { method: "DELETE" }).catch(() => {});
    onChange();
  };

  return (
    <div className="card space-y-4">
      <h2 className="flex items-center gap-2 font-bold text-aubergine-900">
        <HeartHandshake className="size-5 text-aubergine-600" /> Mentors
      </h2>
      {mentors.length === 0 ? (
        <p className="text-sm text-slate-500">No mentors yet. Invite a senior, alumnus or faculty member who has a Pathfinder mentor account.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {mentors.map((m) => (
            <li key={m.id} className="flex items-center gap-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-aubergine-950">
                  {m.mentor.name}
                  {m.mentor.company && <span className="font-normal text-slate-500"> · {m.mentor.company}</span>}
                </div>
                <div className="truncate text-xs text-slate-500">{m.mentor.email}</div>
              </div>
              <span className={`chip ${m.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-marigold-50 text-marigold-800"}`}>
                {m.status === "active" ? (m.invitedBy === "admin" ? "Assigned" : "Active") : "Invited"}
              </span>
              <button className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600" onClick={() => remove(m)} aria-label={m.status === "pending" ? `Cancel invitation to ${m.mentor.name}` : `End mentorship with ${m.mentor.name}`}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={invite} className="space-y-2">
        <label className="block">
          <span className="label">Invite a mentor by email</span>
          <div className="flex gap-2">
            <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="mentor@example.com" required />
            <LoadingButton loading={busy} loadingText="" type="submit" className="btn-accent shrink-0" aria-label="Send invitation">
              <Send className="size-4" /> Invite
            </LoadingButton>
          </div>
        </label>
        <p className="text-[11px] text-slate-500">Once they accept, a mentor sees your scores, resume, projects and speaking practice, never recruiter notes. You can end it any time.</p>
        {sent && <p className="text-sm text-emerald-600">✓ Invitation sent. It shows as “Invited” until they accept.</p>}
        <ErrorNote error={error} />
      </form>
    </div>
  );
}
