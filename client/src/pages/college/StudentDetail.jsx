import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Briefcase, Mail, UserMinus } from "lucide-react";
import { api } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import { ErrorNote, LoadingButton, Ring } from "../../components/ui.jsx";
import Modal from "../../components/Modal.jsx";
import { ActivityList, Loading, MetricBars, RiskChips, RoadmapStages } from "../../components/progress.jsx";
import { fmtDay } from "../../lib/progress.js";
import { Avatar, StatusBadge } from "../recruiter/shared.jsx";
import { AwaitingVerification } from "./shared.jsx";

export default function CollegeStudent() {
  const { user } = useAuth();
  const { id } = useParams();
  const navigate = useNavigate();
  const [s, setS] = useState(null);
  const [error, setError] = useState("");
  const [removing, setRemoving] = useState(false);

  useEffect(() => {
    if (user.verified)
      api(`/college/students/${id}`)
        .then((r) => setS(r.student))
        .catch((e) => setError(e.message));
  }, [id, user.verified]);

  if (!user.verified) return <AwaitingVerification user={user} />;
  if (!s) return error ? <ErrorNote error={error} /> : <Loading />;

  return (
    <div className="space-y-6">
      <Link to="/app/students" className="btn-ghost w-fit">
        <ArrowLeft className="size-4" /> Back to students
      </Link>

      <div className="card flex flex-wrap items-center gap-5">
        <Avatar name={s.name} size="size-16 text-xl" />
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-extrabold text-aubergine-900">{s.name}</h1>
          <div className="text-sm text-aubergine-600">
            {s.targetRole} · <span className="capitalize">{s.level}</span>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-500">
            <a href={`mailto:${s.email}`} className="flex items-center gap-1 hover:text-aubergine-600">
              <Mail className="size-3.5" /> {s.email}
            </a>
            <span>{s.lastActive ? `Last active ${s.lastActive}` : "Never active"}</span>
          </div>
          <div className="mt-2">
            <RiskChips risks={s.risks} max={4} />
          </div>
        </div>
        <button className="btn border border-red-200 bg-red-50 text-red-600 hover:bg-red-100" onClick={() => setRemoving(true)}>
          <UserMinus className="size-4" /> Not our student
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <div className="card flex flex-col items-center text-center">
            <span className="label">Employability index</span>
            <Ring value={s.employability} size={140} label="/ 100" />
            <p className="mt-2 text-xs text-slate-500">{s.verifiedProjects} verified projects</p>
          </div>
          <div className="card">
            <h3 className="mb-3 font-bold text-aubergine-900">Module scores</h3>
            <MetricBars metrics={s.metrics} />
          </div>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <div className="card">
            <h3 className="mb-3 flex items-center gap-2 font-bold text-aubergine-900">
              <Briefcase className="size-4 text-aubergine-600" /> Placement activity
            </h3>
            {s.placements.length === 0 ? (
              <p className="text-sm text-slate-500">No recruiter has moved this student forward yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {s.placements.map((p, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <span className="font-medium text-aubergine-950">{p.company}</span>
                    <span className="flex items-center gap-3">
                      <StatusBadge status={p.status} />
                      <span className="text-xs text-slate-500">{fmtDay(p.at)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="card">
            <h3 className="mb-3 font-bold text-aubergine-900">Roadmap progress</h3>
            <RoadmapStages stages={s.roadmap} />
          </div>
          <div className="card">
            <h3 className="mb-3 font-bold text-aubergine-900">Skills</h3>
            <div className="flex flex-wrap gap-1.5">
              {s.skills.length ? (
                s.skills.map((k) => (
                  <span key={k} className={`chip ${s.skillsVerified.includes(k) ? "bg-emerald-50 text-emerald-700" : "bg-aubergine-50 text-aubergine-700"}`}>
                    {k}
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500">No skills listed</span>
              )}
            </div>
            {s.skillsVerified.length > 0 && <p className="mt-2 text-[11px] text-slate-500">Green skills are backed by a completed project.</p>}
          </div>
          <div className="card">
            <h3 className="mb-3 font-bold text-aubergine-900">Recent activity</h3>
            <ActivityList items={s.recent} />
          </div>
        </div>
      </div>

      {removing && <RemoveStudent student={s} onClose={() => setRemoving(false)} onDone={() => navigate("/app/students")} />}
    </div>
  );
}

function RemoveStudent({ student, onClose, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const remove = async () => {
    setBusy(true);
    try {
      await api(`/college/students/${student.id}`, { method: "DELETE" });
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };
  return (
    <Modal label={`Remove ${student.name}`} onClose={onClose} className="glass-strong w-full max-w-md space-y-4 rounded-[2rem] p-6">
      <h2 className="flex items-center gap-2 font-bold text-red-600">
        <UserMinus className="size-5" /> Remove {student.name}?
      </h2>
      <p className="text-sm text-slate-600">
        Use this if the student linked to your college by mistake. Their progress will no longer be shared with you; they can link again from their portal.
      </p>
      <ErrorNote error={error} />
      <div className="flex justify-end gap-2">
        <button className="btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <LoadingButton loading={busy} loadingText="Removing..." className="btn bg-red-600 text-white hover:bg-red-700" onClick={remove}>
          Remove student
        </LoadingButton>
      </div>
    </Modal>
  );
}
