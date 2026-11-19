import { useState } from "react";
import { CalendarClock, X } from "lucide-react";
import Modal from "../../components/Modal.jsx";
import { STATUS_META, updateStatus } from "./status.js";
import { ErrorNote, LoadingButton } from "../../components/ui.jsx";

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
  return <div className={`grid ${size} shrink-0 place-items-center rounded-full bg-gradient-to-br from-marigold-300 to-marigold-500 font-bold text-aubergine-950`}>{initials}</div>;
}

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
    <Modal label={`Schedule interview with ${candidate.name}`} onClose={onClose} className="glass-strong w-full max-w-md space-y-4 rounded-[2rem] p-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-bold text-aubergine-900">
            <CalendarClock className="size-5 text-aubergine-600" /> Schedule interview
          </h2>
          <button onClick={onClose} className="rounded-lg p-1 hover:bg-aubergine-50" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <p className="text-sm text-slate-500">
          with <b className="text-aubergine-900">{candidate.name}</b> · {candidate.targetRole}
        </p>
        <label className="block">
          <span className="label">Date & time</span>
          <input type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} />
        </label>
        <div>
          <span className="label">Mode</span>
          <div className="grid grid-cols-3 gap-2">
            {["Online", "Onsite", "Phone"].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`rounded-xl border py-2 text-sm ${mode === m ? "border-aubergine-900 bg-aubergine-900 text-white" : "border-aubergine-950/10"}`}>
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
          <LoadingButton loading={busy} loadingText="Scheduling..." className="btn-accent" onClick={save} disabled={!when}>
            Confirm interview
          </LoadingButton>
        </div>
    </Modal>
  );
}

