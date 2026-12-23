import { CheckCircle2, Lightbulb, Plus, ScanSearch, XCircle } from "lucide-react";
import { ErrorNote, LoadingButton, MockNote, ProgressBar, Ring, Select } from "../../../components/ui.jsx";

const GRADE = (s) =>
  s >= 90 ? { letter: "A+", label: "Excellent" } : s >= 80 ? { letter: "A", label: "Strong" } : s >= 70 ? { letter: "B", label: "Good" } : s >= 60 ? { letter: "C", label: "Needs polish" } : s >= 45 ? { letter: "D", label: "Weak" } : { letter: "E", label: "Likely filtered out" };

const BAR = {
  keywords: "bg-ink-600",
  impact: "bg-ink-600",
  verbs: "bg-ink-600",
  completeness: "bg-ink-600",
  formatting: "bg-ink-600",
};

export default function AtsInsights({ ats, roles, role, setRole, jd, setJd, onScan, scanning, error, onAddSkill, skills }) {
  const verdict = !ats ? null : ats.score >= 80 ? ["Strong", "text-emerald-700"] : ats.score >= 60 ? ["Good, needs polish", "text-amber-700"] : ["Likely filtered out", "text-red-700"];
  // Older saved scans don't carry a grade or points, so derive them
  const grade = !ats ? null : ats.grade || GRADE(ats.score);
  const pts = (b) => b.points ?? Math.round((b.score * b.weight) / 100);
  const hasSkill = (k) => skills.some((s) => s.toLowerCase() === k.toLowerCase());

  return (
    <div className="space-y-6">
      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <ScanSearch className="size-5 text-ink-600" />
          <h2 className="font-bold text-ink-900">ATS scan settings</h2>
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Select label="Target role" value={role} onChange={setRole} options={roles} />
          <label className="block lg:col-span-2">
            <span className="label">Job description (optional, for a JD-specific keyword match)</span>
            <textarea className="input h-24 resize-y" placeholder="Paste the job posting here..." value={jd} onChange={(e) => setJd(e.target.value)} />
          </label>
        </div>
        <LoadingButton loading={scanning} loadingText="Scanning resume..." className="btn-accent" onClick={onScan}>
          <ScanSearch className="size-4" /> Run ATS scan
        </LoadingButton>
        <ErrorNote error={error} />
      </div>

      {!ats ? (
        <div className="card py-14 text-center text-sm text-slate-500">Run a scan to see your ATS score, keyword match and fixes.</div>
      ) : (
        <>
          <MockNote show={ats.mock} />
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="card flex flex-col items-center justify-center text-center">
              <span className="label">Resume score</span>
              <Ring value={ats.score} size={150} label="/ 100" />
              <div className="mt-2 flex items-center gap-2">
                <span className="rounded-lg bg-navy-900 px-2 py-0.5 text-lg font-extrabold text-white">{grade.letter}</span>
                <span className={`font-semibold ${verdict[1]}`}>{grade.label}</span>
              </div>
              <div className="mt-1 text-xs text-slate-500">80+ is strong for this role · 90+ is excellent</div>
              <div className="mt-1 text-xs text-slate-500">
                {ats.role} · keywords from {ats.keywordSource}
              </div>
            </div>
            <div className="card space-y-4 lg:col-span-2">
              <div className="flex items-baseline justify-between">
                <h3 className="font-bold text-ink-900">Marks breakdown</h3>
                <span className="text-sm font-bold text-navy-900">
                  {ats.breakdown.reduce((s, b) => s + pts(b), 0)} / 100
                </span>
              </div>
              {ats.breakdown.map((b) => (
                <div key={b.id}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{b.label}</span>
                    <span className="font-semibold text-ink-900">
                      {pts(b)} / {b.weight} <span className="text-xs font-normal text-slate-500">({b.score}%)</span>
                    </span>
                  </div>
                  <ProgressBar value={b.score} color={BAR[b.id]} />
                </div>
              ))}
              {ats.fit?.counts < 100 && (
                <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  Your resume mentions {ats.fit.percent}% of the skills this role looks for, so your bullets count for {ats.fit.counts}% of their marks. Show more of the role&apos;s skills in use, or scan against a role closer to your work.
                </p>
              )}
              <div className="flex flex-wrap gap-2 pt-1 text-xs text-slate-500">
                <span className="chip bg-slate-100">{ats.stats.totalWords} words</span>
                <span className="chip bg-slate-100">{ats.stats.bulletCount} bullets</span>
                <span className="chip bg-amber-50 text-amber-700">{ats.stats.weakBullets} weak bullets</span>
              </div>
            </div>
          </div>

          <div className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-ink-900">Keyword match</h3>
              <span className="chip bg-ink-50 text-ink-700">
                {ats.keywords.matched.length} / {ats.keywords.total} matched
              </span>
            </div>
            <div>
              <div className="label text-emerald-700!">Found in your resume</div>
              <div className="flex flex-wrap gap-1.5">
                {ats.keywords.matched.length ? (
                  ats.keywords.matched.map((k) => (
                    <span key={k} className="chip gap-1 border border-emerald-200 bg-emerald-50 py-1 text-emerald-700">
                      <CheckCircle2 className="size-3" /> {k}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-slate-500 italic">None yet</span>
                )}
              </div>
            </div>
            {ats.keywords.listedOnly?.length > 0 && (
              <p className="text-sm text-slate-600">
                Only in your skills list, so worth half: <b>{ats.keywords.listedOnly.join(", ")}</b>. Mention them in the bullet where you used them.
              </p>
            )}
            <div>
              <div className="label text-red-700!">Missing keywords: click to add the ones you actually know to Skills</div>
              <div className="flex flex-wrap gap-1.5">
                {ats.keywords.missing.length ? (
                  ats.keywords.missing.map((k) =>
                    hasSkill(k) ? (
                      <span key={k} className="chip gap-1 bg-slate-100 py-1 text-slate-500 line-through">
                        {k}
                      </span>
                    ) : (
                      <button key={k} onClick={() => onAddSkill(k)} className="chip gap-1 border border-red-200 bg-red-50 py-1 text-red-700 hover:bg-red-100">
                        <Plus className="size-3" /> {k}
                      </button>
                    )
                  )
                ) : (
                  <span className="text-xs text-emerald-700">Great coverage! All target keywords are present.</span>
                )}
              </div>
              <p className="mt-2 text-[11px] text-slate-600">Added skills count after your next scan. Only list skills you can defend in an interview.</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card">
              <h3 className="mb-3 font-bold text-ink-900">Section checklist</h3>
              <ul className="space-y-2">
                {ats.checks.map((c) => (
                  <li key={c.label} className="flex items-center gap-2 text-sm">
                    {c.ok ? <CheckCircle2 className="size-4 text-emerald-500" /> : <XCircle className="size-4 text-red-400" />}
                    <span className={c.ok ? "" : "text-slate-500"}>{c.label}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="card">
              <h3 className="mb-3 flex items-center gap-2 font-bold text-ink-900">
                <Lightbulb className="size-5 text-amber-500" /> Top fixes
              </h3>
              <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-600">
                {ats.suggestions.map((s, i) => <li key={i}>{s}</li>)}
              </ol>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
