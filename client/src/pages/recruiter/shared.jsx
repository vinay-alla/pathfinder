import { useState } from "react";
import { CalendarClock, X } from "lucide-react";
import { api } from "../../lib/api.js";
import { ErrorNote, LoadingButton } from "../../components/ui.jsx";

export const STATUS_META = {
  new: { label: "New", chip: "bg-slate-100 text-slate-600", bar: "bg-slate-400" },
  shortlisted: { label: "Shortlisted", chip: "bg-emerald-50 text-emerald-700", bar: "bg-emerald-500" },
  interview: { label: "Interview", chip: "bg-indigo-50 text-indigo-700", bar: "bg-indigo-500" },
  hired: { label: "Hired", chip: "bg-blue-50 text-brand-600", bar: "bg-brand-500" },
  rejected: { label: "Rejected", chip: "bg-red-50 text-red-600", bar: "bg-red-400" },
};

export function StatusBadge({ status }) {
  const m = STATUS_META[status] || STATUS_META.new;
  return <span className={`chip ${m.chip}`}>{m.label}</span>;
}

export function Avatar({ name, size = "size-11" }) {
  const initials = name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return <div className={`grid ${size} shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-navy-900 font-bold text-white`}>{initials}</div>;
}

export const updateStatus = (candidateId, body) => api(`/recruiter/pipeline/${candidateId}`, { method: "PATCH", body });

// Default slot: tomorrow 10:00 local time, formatted for <input type="datetime-local">
function defaultSlot() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(10, 0, 0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function ScheduleModal({ candidate, onClose, onDone }) {
  const [when, setWhen] = useState(defaultSlot());
  const [mode, setMode] = useState("Online");
  const [notes, setNotes] = useState(candidate.notes || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      await updateStatus(candidate.id, { status: "interview", interviewAt: new Date(when).toISOString(), interviewMode: mode, notes });
      onDone();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
      <div className="card w-full max-w-md space-y-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-bold text-navy-900">
            <CalendarClock className="size-5 text-brand-500" /> Schedule interview
          </h2>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-slate-100" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <p className="text-sm text-slate-500">
          with <b className="text-navy-900">{candidate.name}</b> · {candidate.targetRole}
        </p>
        <label className="block">
          <span className="label">Date & time</span>
          <input type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} />
        </label>
        <div>
          <span className="label">Mode</span>
          <div className="grid grid-cols-3 gap-2">
            {["Online", "Onsite", "Phone"].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`rounded-xl border py-2 text-sm ${mode === m ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200"}`}>
                {m}
              </button>
            ))}
          </div>
        </div>
        <label className="block">
          <span className="label">Notes (private to you)</span>
          <textarea className="input h-20 resize-none" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Panel, topics to probe, links..." />
        </label>
        <ErrorNote error={error} />
        <div className="flex justify-end gap-2">
          <button className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <LoadingButton loading={busy} loadingText="Scheduling..." className="btn-blue" onClick={save} disabled={!when}>
            Confirm interview
          </LoadingButton>
        </div>
      </div>
    </div>
  );
}

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
