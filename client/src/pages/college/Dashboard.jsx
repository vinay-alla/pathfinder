import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, AlertTriangle, ArrowRight, Award, Briefcase, Gauge, Users } from "lucide-react";
import { api } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import { ErrorNote, PageHeader, Select } from "../../components/ui.jsx";
import MarketPulse from "../../components/MarketPulse.jsx";
import { useDemand } from "../../lib/demand.js";
import { BarCard, Loading, RiskChips, StatTile } from "../../components/progress.jsx";
import { STATUS_META } from "../recruiter/status.js";
import { Avatar } from "../recruiter/shared.jsx";
import { AwaitingVerification, NoStudentsYet } from "./shared.jsx";

export default function CollegeDashboard() {
  const { user } = useAuth();
  const [d, setD] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user.verified) api("/college/overview").then(setD).catch((e) => setError(e.message));
  }, [user.verified]);

  if (!user.verified) return <AwaitingVerification user={user} />;
  if (!d) return error ? <ErrorNote error={error} /> : <Loading />;

  const p = d.placements;
  return (
    <div className="space-y-6">
      <PageHeader
        tag="Placement cell"
        title={d.institution.name}
        subtitle="Readiness, learning progress and placement outcomes for students who linked their profile to your college."
        right={
          <Link to="/app/students" className="btn-primary">
            <Users className="size-4" /> All students
          </Link>
        }
      />

      {d.totals.students === 0 ? (
        <NoStudentsYet name={d.institution.name} />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatTile label="Students linked" value={d.totals.students} icon={Users} />
            <StatTile label="Avg employability" value={d.totals.avgEmployability} icon={Gauge} tone="text-ink-600" hint="out of 100" />
            <StatTile label="Active this week" value={d.totals.active7} icon={Activity} tone="text-emerald-700" hint={`${Math.round((d.totals.active7 / d.totals.students) * 100)}% of the cohort`} />
            <StatTile label="At risk" value={d.totals.atRisk} icon={AlertTriangle} tone="text-red-700" hint="2 or more warning signs" />
          </div>

          <div className="card">
            <h3 className="mb-4 font-bold text-ink-900">Cohort averages</h3>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                ["ATS resume", d.averages.ats],
                ["Communication", d.averages.communication],
                ["Roadmap progress", d.averages.roadmap],
                ["Employability", d.averages.employability],
              ].map(([l, v]) => (
                <div key={l} title={`${l}: average ${v} / 100`}>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="text-slate-600">{l}</span>
                    <span className="font-semibold text-ink-900">{v}</span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-ink-600" style={{ width: v > 0 ? `max(${v}%, 6px)` : 0 }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <BarCard title="Readiness distribution" subtitle="Students in each employability band" rows={d.readinessBands.map((b) => ({ label: b.label, value: b.count }))} unit="students" />
            <BarCard
              title="Module progress"
              subtitle="Average score or completion per Pathfinder module"
              rows={d.modules.map((m) => ({ label: m.label, value: m.average }))}
              unit="average"
              max={100}
              suffix="%"
            />
          </div>

          <CohortMarket roles={d.targetRoles} />

          <div className="card">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="flex items-center gap-2 font-bold text-ink-900">
                <Briefcase className="size-4 text-ink-600" /> Placement outcomes
              </h3>
              <span className="text-xs text-slate-500">From recruiter pipelines on Pathfinder · {p.placementRate}% of the cohort placed</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {["shortlisted", "interview", "hired"].map((s) => (
                <Link key={s} to={`/app/students?filter=${s}`} className="rounded-2xl border border-ink-950/10 bg-white/50 p-4 transition hover:bg-white/80">
                  <span className={`chip ${STATUS_META[s].chip}`}>{STATUS_META[s].label}</span>
                  <div className="mt-2 text-3xl font-extrabold text-ink-900">{p.students[s]}</div>
                  <div className="text-xs text-slate-500">
                    students · {p.entries.find((e) => e.status === s)?.count || 0} pipeline {(p.entries.find((e) => e.status === s)?.count || 0) === 1 ? "entry" : "entries"}
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <StudentList
              title="Students who need attention"
              icon={AlertTriangle}
              empty="No one is at risk right now."
              students={d.atRisk}
              link="/app/students?filter=at-risk"
              render={(s) => <RiskChips risks={s.risks} max={2} />}
            />
            <StudentList
              title="Most placement-ready"
              icon={Award}
              empty="No students yet."
              students={d.top}
              link="/app/students"
              render={(s) => <span className="text-lg font-extrabold text-ink-900">{s.employability}</span>}
            />
          </div>
        </>
      )}
    </div>
  );
}

function CohortMarket({ roles }) {
  const [role, setRole] = useState(roles[0]?.role || "");
  const demand = useDemand(role);
  return (
    <MarketPulse
      demand={demand}
      role={role}
      action={
        roles.length > 0 && (
          <div className="w-64">
            <Select ariaLabel="Target role" value={role} onChange={setRole} options={roles.map((r) => [r.role, `${r.role} (${r.count})`])} />
          </div>
        )
      }
    />
  );
}

function StudentList({ title, icon: Icon, students, empty, link, render }) {
  return (
    <div className="card">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="flex items-center gap-2 font-bold text-ink-900">
          <Icon className="size-4 text-ink-600" /> {title}
        </h3>
        <Link to={link} className="flex items-center gap-1 text-xs font-semibold text-ink-600 hover:text-ink-900">
          View all <ArrowRight className="size-3.5" />
        </Link>
      </div>
      {students.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {students.map((s) => (
            <li key={s.id}>
              <Link to={`/app/students/${s.id}`} className="flex items-center gap-3 rounded-xl px-1 py-2.5 hover:bg-white/60">
                <Avatar name={s.name} size="size-9 text-sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-ink-950">{s.name}</div>
                  <div className="truncate text-xs text-slate-500">{s.targetRole}</div>
                </div>
                <div className="shrink-0">{render(s)}</div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
