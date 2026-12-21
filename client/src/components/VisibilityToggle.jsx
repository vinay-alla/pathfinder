import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.jsx";

/** The student's choice to be found by recruiters, shown where they build what recruiters read. */
export default function VisibilityToggle() {
  const { user, setUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const on = !!user.openToRecruiters;

  const toggle = async () => {
    setBusy(true);
    setError("");
    try {
      const r = await api("/account/settings", { method: "PUT", body: { openToRecruiters: !on } });
      setUser(r.user);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`card flex flex-wrap items-center justify-between gap-3 py-4 ${on ? "border-emerald-200" : ""}`}>
      <div className="flex min-w-0 items-start gap-3">
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${on ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
          {on ? <Eye className="size-4.5" /> : <EyeOff className="size-4.5" />}
        </span>
        <div className="min-w-0 text-sm">
          <p className="font-semibold text-ink-900">{on ? "Recruiters can find you" : "Hidden from recruiters"}</p>
          <p className="text-slate-500">
            {on
              ? "Recruiters on Pathfinder can see this resume, your scores and Skill Vault, and can shortlist you."
              : "Only recruiters whose jobs you apply to can see your resume. Turn this on to be found by any recruiter."}
          </p>
          {error && <p className="mt-1 text-red-700">{error}</p>}
        </div>
      </div>
      <button role="switch" aria-checked={on} aria-label="Let recruiters find me" disabled={busy} onClick={toggle} className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-60 ${on ? "bg-emerald-500" : "bg-slate-300"}`}>
        <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${on ? "left-6" : "left-1"}`} />
      </button>
    </div>
  );
}
