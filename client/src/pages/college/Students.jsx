import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import { api } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import { ErrorNote, PageHeader } from "../../components/ui.jsx";
import { Loading, RiskChips } from "../../components/progress.jsx";
import { Avatar, StatusBadge } from "../recruiter/shared.jsx";
import { AwaitingVerification } from "./shared.jsx";

const FILTERS = [
  ["", "All"],
  ["at-risk", "At risk"],
  ["shortlisted", "Shortlisted"],
  ["interview", "Interviewing"],
  ["hired", "Placed"],
];

export default function CollegeStudents() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const filter = params.get("filter") || "";
  const [q, setQ] = useState("");
  const [students, setStudents] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user.verified) return;
    const t = setTimeout(() => {
      const qs = new URLSearchParams({ q, filter });
      api(`/college/students?${qs}`)
        .then((r) => setStudents(r.students))
        .catch((e) => setError(e.message));
    }, 200);
    return () => clearTimeout(t);
  }, [q, filter, user.verified]);

  if (!user.verified) return <AwaitingVerification user={user} />;

  return (
    <div className="space-y-6">
      <PageHeader tag="Placement cell" title="Students" subtitle="Everyone who linked their Pathfinder profile to your college, ranked by employability." />

      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter students">
          {FILTERS.map(([v, l]) => (
            <button key={v} className={`pill-tab ${v === filter ? "pill-tab-active" : ""}`} aria-pressed={v === filter} onClick={() => setParams(v ? { filter: v } : {})}>
              {l}
            </button>
          ))}
        </div>
        <label className="relative">
          <span className="sr-only">Search students</span>
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-500" />
          <input className="input w-64 pl-9" placeholder="Search name or target role" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
      </div>

      <ErrorNote error={error} />
      {!students ? (
        !error && <Loading />
      ) : students.length === 0 ? (
        <div className="card py-12 text-center text-sm text-slate-500">No students match this view.</div>
      ) : (
        <div className="card overflow-x-auto p-0">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="text-left text-[11px] text-slate-500 uppercase">
              <tr>
                <th className="px-5 py-3 font-semibold">Student</th>
                <th className="px-3 py-3 font-semibold">Employability</th>
                <th className="px-3 py-3 font-semibold">ATS</th>
                <th className="px-3 py-3 font-semibold">Communication</th>
                <th className="px-3 py-3 font-semibold">Roadmap</th>
                <th className="px-3 py-3 font-semibold">Placement</th>
                <th className="px-3 py-3 font-semibold">Signals</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-aubergine-950/10">
              {students.map((s) => (
                <tr key={s.id} className="hover:bg-white/50">
                  <td className="px-5 py-3">
                    <Link to={`/app/students/${s.id}`} className="flex items-center gap-3">
                      <Avatar name={s.name} size="size-9 text-sm" />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-aubergine-950 hover:underline">{s.name}</span>
                        <span className="block truncate text-xs text-slate-500">{s.targetRole}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-3 py-3 text-lg font-extrabold text-aubergine-900">{s.employability}</td>
                  <td className="px-3 py-3">{s.metrics.resumeScore}</td>
                  <td className="px-3 py-3">{s.metrics.communicationScore}</td>
                  <td className="px-3 py-3">{s.metrics.roadmapProgress}%</td>
                  <td className="px-3 py-3">{s.placement ? <StatusBadge status={s.placement} /> : <span className="text-xs text-slate-500">—</span>}</td>
                  <td className="px-3 py-3">
                    <RiskChips risks={s.risks} max={2} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
