import { useEffect, useState } from "react";
import { api } from "../../lib/api.js";
import DayBars from "../../components/DayBars.jsx";
import Spinner from "../../components/Spinner.jsx";
import { ErrorNote, Select } from "../../components/ui.jsx";
import AdminTabs from "./AdminTabs.jsx";

const PAGES = {
  "/": "Landing", "/start": "Onboarding", "/login": "Sign in", "/privacy": "Privacy", "/live-jobs": "Live jobs (public)",
  "/app": "Home", "/app/skill-gap": "Skill Gap", "/app/dsa": "DSA Practice", "/app/resume": "ATS Resume", "/app/learn/lesson": "A lesson",
  "/app/candidate": "A candidate", "/app/students/one": "A student (college)", "/app/mentee": "A mentee", "/app/mentoring": "Mentors & College",
};
const pageLabel = (p) => PAGES[p] || p.replace("/app/", "").replaceAll("-", " ").replace(/^./, (c) => c.toUpperCase());
const RANGES = { "7 days": 7, "30 days": 30, "90 days": 90 };

export default function Usage() {
  const [range, setRange] = useState("30 days");
  const [demo, setDemo] = useState(false);
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let gone = false;
    api(`/admin/usage?days=${RANGES[range]}${demo ? "&demo=1" : ""}`)
      .then((r) => !gone && (setReport(r), setError("")))
      .catch((e) => !gone && setError(e.message));
    return () => {
      gone = true;
    };
  }, [range, demo]);

  const total = report?.days.reduce((n, d) => n + d.views, 0);
  return (
    <div className="space-y-6">
      <AdminTabs title="Usage" subtitle="Daily totals counted by Pathfinder itself. Nobody is identified, and browsers that ask not to be tracked aren't counted." />
      <div className="flex flex-wrap items-end gap-4">
        <Select label="Period" value={range} onChange={setRange} options={Object.keys(RANGES)} />
        <label className="flex items-center gap-2 pb-2.5 text-sm">
          <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} /> Include demo accounts
        </label>
      </div>
      <ErrorNote error={error} />
      {!report ? (
        !error && <div className="grid h-40 place-items-center"><Spinner /></div>
      ) : (
        <>
          <section className="card">
            <div className="mb-4 flex items-baseline justify-between">
              <h2 className="font-bold text-ink-900">Page views</h2>
              <span className="text-xs text-slate-500">{total.toLocaleString("en-IN")} in {range}</span>
            </div>
            <DayBars data={report.days.map((d) => ({ day: d.day, n: d.views }))} />
          </section>
          <div className="grid gap-6 lg:grid-cols-3">
            <Ranked title="Most opened pages" rows={report.pages.map((p) => ({ ...p, name: pageLabel(p.name) }))} />
            <Ranked title="Features used" rows={report.features} />
            <Ranked title="Views by kind of account" rows={report.roles.map((r) => ({ ...r, name: r.name === "visitor" ? "Signed out" : r.name.replace(/^./, (c) => c.toUpperCase()) }))} />
          </div>
        </>
      )}
    </div>
  );
}

function Ranked({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <section className="card">
      <h2 className="mb-4 font-bold text-ink-900">{title}</h2>
      {rows.length ? (
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.name} className="text-sm">
              <div className="mb-1 flex justify-between gap-3">
                <span className="text-ink-900">{r.name}</span>
                <span className="tabular-nums text-slate-600">{r.n.toLocaleString("en-IN")}</span>
              </div>
              <div aria-hidden className="h-2 rounded-r-[4px] bg-ink-600" style={{ width: `max(${(r.n / max) * 100}%, 4px)` }} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-500">Nothing counted in this period.</p>
      )}
    </section>
  );
}
