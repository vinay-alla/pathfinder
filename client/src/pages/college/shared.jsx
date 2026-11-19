import { useState } from "react";
import { Link } from "react-router-dom";
import { Building2, Hourglass, Link2, RefreshCw } from "lucide-react";
import { api } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import { LoadingButton, PageHeader } from "../../components/ui.jsx";

// Shown until an admin confirms this account belongs to the college's placement cell
export function AwaitingVerification({ user }) {
  const { setUser } = useAuth();
  const [checking, setChecking] = useState(false);
  const [checked, setChecked] = useState(false);
  const check = async () => {
    setChecking(true);
    try {
      setUser((await api("/auth/me")).user);
    } finally {
      setChecking(false);
      setChecked(true);
    }
  };
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader tag="Placement cell" title="Awaiting verification" />
      <div className="card space-y-4">
        <div className="flex items-start gap-4">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-marigold-50 text-marigold-700">
            <Hourglass className="size-6" />
          </div>
          <div className="space-y-2 text-sm text-slate-600">
            <p>
              Student data is private, so a Pathfinder admin checks every college account before students can link to it. Once verified, your cohort dashboard
              appears here automatically.
            </p>
            <p>
              <b className="text-aubergine-900">Institution name:</b> {user.company || <span className="text-red-600">not set</span>}
            </p>
            <p className="text-xs text-slate-500">
              Set your institution's full name in Settings first; students search for it when they link their profile, and it is locked after verification.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link to="/app/settings" className="btn-primary">
            <Building2 className="size-4" /> {user.company ? "Edit institution name" : "Set institution name"}
          </Link>
          <LoadingButton loading={checking} loadingText="Checking..." className="btn-ghost" onClick={check}>
            <RefreshCw className="size-4" /> Check status
          </LoadingButton>
          {checked && !checking && <span className="text-xs text-slate-500">Still waiting for an admin.</span>}
        </div>
      </div>
    </div>
  );
}

export function NoStudentsYet({ name }) {
  return (
    <div className="card flex flex-col items-center gap-3 py-12 text-center">
      <div className="grid size-12 place-items-center rounded-2xl bg-aubergine-50 text-aubergine-600">
        <Link2 className="size-6" />
      </div>
      <h3 className="font-bold text-aubergine-900">No students linked yet</h3>
      <p className="max-w-md text-sm text-slate-500">
        Ask your students to open <b>Mentors &amp; College</b> in their Pathfinder portal and confirm <b>{name}</b>. Only students who confirm the link appear here.
      </p>
    </div>
  );
}
