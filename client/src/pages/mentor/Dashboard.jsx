import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, Check, Inbox, Target, Users, X } from "lucide-react";
import { api, post } from "../../lib/api.js";
import { ErrorNote, PageHeader, ProgressBar } from "../../components/ui.jsx";
import { Loading, RiskChips, StatTile } from "../../components/progress.jsx";
import { fmtDay } from "../../lib/progress.js";
import { Avatar } from "../recruiter/shared.jsx";

export default function MentorDashboard() {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(() => api("/mentor/mentees").then(setD).catch((e) => setError(e.message)), []);
  useEffect(() => {
    load();
  }, [load]);

  const respond = async (id, accept) => {
    setBusy(id);
    setError("");
    try {
      await post(`/mentor/invitations/${id}`, { accept });
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  if (!d) return error ? <ErrorNote error={error} /> : <Loading />;

  const openGoals = d.mentees.reduce((s, m) => s + m.goals.open, 0);
  const overdue = d.mentees.reduce((s, m) => s + m.goals.overdue, 0);

  return (
    <div className="space-y-6">
      <PageHeader tag="Mentor" title="My Mentees" subtitle="Follow your mentees' progress, leave feedback on their work and set goals with due dates." />
      <ErrorNote error={error} />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label="Mentees" value={d.mentees.length} icon={Users} />
        <StatTile label="Open goals" value={openGoals} icon={Target} tone="text-aubergine-600" />
        <StatTile label="Overdue goals" value={overdue} icon={CalendarClock} tone={overdue ? "text-red-600" : "text-slate-500"} />
      </div>

      {d.invitations.length > 0 && (
        <div className="card">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-aubergine-900">
            <Inbox className="size-4 text-marigold-600" /> Mentorship requests
          </h3>
          <ul className="divide-y divide-slate-100">
            {d.invitations.map((inv) => (
              <li key={inv.id} className="flex flex-wrap items-center gap-3 py-3">
                <Avatar name={inv.student.name} size="size-10 text-sm" />
                <div className="min-w-0 flex-1 text-sm">
                  <div className="font-semibold text-aubergine-950">{inv.student.name}</div>
                  <div className="text-xs text-slate-500">
                    {inv.student.targetRole || "No target role yet"} · {inv.student.email} · asked {fmtDay(inv.at)}
                  </div>
                </div>
                <div className="flex gap-2">
                  <button className="btn-accent px-3 py-1.5 text-xs" disabled={busy === inv.id} onClick={() => respond(inv.id, true)}>
                    <Check className="size-3.5" /> Accept
                  </button>
                  <button className="btn-ghost px-3 py-1.5 text-xs" disabled={busy === inv.id} onClick={() => respond(inv.id, false)}>
                    <X className="size-3.5" /> Decline
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-slate-500">Accepting lets you see the student's scores, resume, projects and speaking practice until either of you ends the mentorship.</p>
        </div>
      )}

      {d.mentees.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 py-12 text-center">
          <div className="grid size-12 place-items-center rounded-2xl bg-aubergine-50 text-aubergine-600">
            <Users className="size-6" />
          </div>
          <h3 className="font-bold text-aubergine-900">No mentees yet</h3>
          <p className="max-w-md text-sm text-slate-500">
            Students invite you from <b>Mentors &amp; College</b> in their portal using your email, or a Pathfinder admin can assign them to you.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="grid h-fit gap-4 sm:grid-cols-2 lg:col-span-2 lg:grid-cols-1 xl:grid-cols-2">
            {d.mentees.map((m) => (
              <Link key={m.id} to={`/app/mentees/${m.id}`} className="card block space-y-3 transition hover:-translate-y-0.5">
                <div className="flex items-center gap-3">
                  <Avatar name={m.name} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-aubergine-950">{m.name}</div>
                    <div className="truncate text-xs text-slate-500">{m.targetRole}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-extrabold text-aubergine-900">{m.employability}</div>
                    <div className="text-[10px] text-slate-500 uppercase">employability</div>
                  </div>
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-xs text-slate-500">
                    <span>Roadmap</span>
                    <span>{m.metrics.roadmapProgress}%</span>
                  </div>
                  <ProgressBar value={m.metrics.roadmapProgress} color="bg-marigold-500" />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {m.goals.open} open goal{m.goals.open === 1 ? "" : "s"}
                    {m.goals.overdue > 0 && <b className="text-red-600"> · {m.goals.overdue} overdue</b>}
                  </span>
                  <span>{m.lastActive ? `Active ${m.lastActive}` : "Never active"}</span>
                </div>
                <RiskChips risks={m.risks} max={2} />
              </Link>
            ))}
          </div>
          <div className="card h-fit">
            <h3 className="mb-3 flex items-center gap-2 font-bold text-aubergine-900">
              <CalendarClock className="size-4 text-aubergine-600" /> Upcoming goals
            </h3>
            {d.upcoming.length === 0 ? (
              <p className="text-sm text-slate-500">No goals with due dates. Open a mentee to set one.</p>
            ) : (
              <ul className="space-y-3">
                {d.upcoming.map((g) => {
                  const late = new Date(g.dueAt) < new Date();
                  return (
                    <li key={g.id}>
                      <Link to={`/app/mentees/${g.student}`} className="block rounded-xl p-2 hover:bg-white/60">
                        <div className="text-sm font-semibold text-aubergine-950">{g.title}</div>
                        <div className={`text-xs ${late ? "font-semibold text-red-600" : "text-slate-500"}`}>
                          {g.studentName} · {late ? "was due" : "due"} {fmtDay(g.dueAt)}
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
