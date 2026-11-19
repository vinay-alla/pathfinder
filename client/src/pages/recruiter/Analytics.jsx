import { useEffect, useState } from "react";
import { Award, Building2, Percent, Target, Users } from "lucide-react";
import { api } from "../../lib/api.js";
import { ErrorNote, PageHeader, Select } from "../../components/ui.jsx";
import Spinner from "../../components/Spinner.jsx";
import { STATUS_META } from "./status.js";

export default function Analytics() {
  const [jobs, setJobs] = useState([]);
  const [jobId, setJobId] = useState("");
  const [d, setD] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/recruiter/jobs").then((r) => setJobs(r.jobs)).catch(() => {});
  }, []);
  useEffect(() => {
    api(`/recruiter/analytics${jobId ? `?jobId=${jobId}` : ""}`).then(setD).catch((e) => setError(e.message));
  }, [jobId]);

  if (!d) return error ? <ErrorNote error={error} /> : <div className="grid h-64 place-items-center"><Spinner /></div>;

  const tiles = [
    ["Total talent", d.totals.talent, Users, "text-slate-500"],
    ["Strong matches (70+)", d.totals.strongMatches, Award, "text-emerald-600"],
    ["Hire rate", `${d.totals.hireRate}%`, Percent, "text-aubergine-600"],
    [jobId ? "Avg role match" : "Avg employability", d.totals.avgRoleMatch, Target, "text-aubergine-600"],
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        tag="Recruiter · Talent analytics"
        title="Talent Analytics"
        subtitle="Hiring funnel, score averages, skill supply and campus distribution across your candidate pool."
        right={
          jobs.length > 0 && (
            <div className="w-60">
              <Select value={jobId} onChange={setJobId} options={[["", "Whole talent pool"], ...jobs.map((j) => [j._id, `Match: ${j.title}`])]} />
            </div>
          )
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map(([label, value, Icon, tone]) => (
          <div key={label} className="card">
            <div className={`flex items-center gap-1.5 text-[11px] font-semibold uppercase ${tone}`}>
              <Icon className="size-3.5" /> {label}
            </div>
            <div className="mt-2 text-3xl font-extrabold text-aubergine-900">{value}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3 className="mb-4 font-bold text-aubergine-900">Average candidate scores</h3>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["ATS resume", d.averages.ats],
            ["Coding", d.averages.coding],
            ["Communication", d.averages.communication],
            ["Employability", d.averages.employability],
          ].map(([l, v]) => (
            <div key={l} title={`${l}: average ${v} / 100`}>
              <div className="mb-1.5 flex justify-between text-sm">
                <span className="text-slate-600">{l}</span>
                <span className="font-semibold text-aubergine-900">{v}</span>
              </div>
              <Track value={v} max={100} />
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <BarCard
          title="Hiring funnel"
          subtitle="Candidates at each stage of your pipeline"
          rows={d.funnel.map((f) => ({ label: STATUS_META[f.status].label, value: f.count }))}
          unit="candidates"
        />
        <BarCard title="Employability distribution" subtitle="How many candidates fall in each score band" rows={d.scoreBands.map((b) => ({ label: b.label, value: b.count }))} unit="candidates" />
        <BarCard title="Top skills in the pool" subtitle="Number of candidates listing each skill" rows={d.topSkills.map((s) => ({ label: s.skill, value: s.count }))} unit="candidates" />
        <BarCard
          title={
            <span className="flex items-center gap-2">
              <Building2 className="size-4 text-aubergine-600" /> Campus distribution
            </span>
          }
          subtitle="Candidates per college"
          rows={d.colleges.map((c) => ({ label: c.college, value: c.count }))}
          unit="candidates"
        />
      </div>
    </div>
  );
}

// Single-hue horizontal bars: one measure, so one color; values are direct-labeled in text ink
function BarCard({ title, subtitle, rows, unit }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <div className="card">
      <h3 className="font-bold text-aubergine-900">{title}</h3>
      <p className="mb-4 text-xs text-slate-500">{subtitle}</p>
      {rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">No data yet</p>
      ) : (
        <div className="space-y-2.5">
          {rows.map((r) => (
            <div key={r.label} className="group grid grid-cols-[7.5rem_1fr_2rem] items-center gap-3 text-sm" title={`${r.label}: ${r.value} ${unit}`}>
              <span className="truncate text-slate-600">{r.label}</span>
              <Track value={r.value} max={max} />
              <span className="text-right font-semibold text-aubergine-900">{r.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Track({ value, max }) {
  return (
    <div className="h-3 w-full rounded-full bg-slate-100">
      <div
        className="h-full rounded-full bg-aubergine-600 transition-all group-hover:bg-aubergine-700"
        style={{ width: value > 0 ? `max(${(value / max) * 100}%, 6px)` : 0 }}
      />
    </div>
  );
}
