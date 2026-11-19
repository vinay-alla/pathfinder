import { CheckCircle2, Lightbulb, Plus, ScanSearch, XCircle } from "lucide-react";
import { ErrorNote, LoadingButton, MockNote, ProgressBar, Ring, Select } from "../../../components/ui.jsx";

const BAR = {
  keywords: "bg-aubergine-600",
  impact: "bg-aubergine-600",
  verbs: "bg-aubergine-600",
  completeness: "bg-aubergine-600",
  formatting: "bg-aubergine-600",
};

export default function AtsInsights({ ats, roles, role, setRole, jd, setJd, onScan, scanning, error, onAddSkill, skills }) {
  const verdict = !ats ? null : ats.score >= 80 ? ["Strong", "text-emerald-600"] : ats.score >= 60 ? ["Good, needs polish", "text-amber-600"] : ["Likely filtered out", "text-red-600"];
  const hasSkill = (k) => skills.some((s) => s.toLowerCase() === k.toLowerCase());

  return (
    <div className="space-y-6">
      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <ScanSearch className="size-5 text-aubergine-600" />
          <h2 className="font-bold text-aubergine-900">ATS scan settings</h2>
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
              <span className="label">ATS score</span>
              <Ring value={ats.score} size={150} label="/ 100" />
              <div className={`mt-2 font-semibold ${verdict[1]}`}>{verdict[0]}</div>
              <div className="mt-1 text-xs text-slate-500">
                {ats.role} · keywords from {ats.keywordSource}
              </div>
            </div>
            <div className="card space-y-4 lg:col-span-2">
              <h3 className="font-bold text-aubergine-900">Score breakdown</h3>
              {ats.breakdown.map((b) => (
                <div key={b.id}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>
                      {b.label} <span className="text-xs text-slate-500">({b.weight}%)</span>
                    </span>
                    <span className="font-semibold text-aubergine-900">{b.score}%</span>
                  </div>
                  <ProgressBar value={b.score} color={BAR[b.id]} />
                </div>
              ))}
              <div className="flex flex-wrap gap-2 pt-1 text-xs text-slate-500">
                <span className="chip bg-slate-100">{ats.stats.totalWords} words</span>
                <span className="chip bg-slate-100">{ats.stats.bulletCount} bullets</span>
                <span className="chip bg-amber-50 text-amber-700">{ats.stats.weakBullets} weak bullets</span>
              </div>
            </div>
          </div>

          <div className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-aubergine-900">Keyword match</h3>
              <span className="chip bg-aubergine-50 text-aubergine-700">
                {ats.keywords.matched.length} / {ats.keywords.total} matched
              </span>
            </div>
            <div>
              <div className="label text-emerald-600!">Found in your resume</div>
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
            <div>
              <div className="label text-red-500!">Missing keywords: click to add the ones you actually know to Skills</div>
              <div className="flex flex-wrap gap-1.5">
                {ats.keywords.missing.length ? (
                  ats.keywords.missing.map((k) =>
                    hasSkill(k) ? (
                      <span key={k} className="chip gap-1 bg-slate-100 py-1 text-slate-500 line-through">
                        {k}
                      </span>
                    ) : (
                      <button key={k} onClick={() => onAddSkill(k)} className="chip gap-1 border border-red-200 bg-red-50 py-1 text-red-600 hover:bg-red-100">
                        <Plus className="size-3" /> {k}
                      </button>
                    )
                  )
                ) : (
                  <span className="text-xs text-emerald-600">Great coverage! All target keywords are present.</span>
                )}
              </div>
              <p className="mt-2 text-[11px] text-slate-500">Added skills count after your next scan. Only list skills you can defend in an interview.</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card">
              <h3 className="mb-3 font-bold text-aubergine-900">Section checklist</h3>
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
              <h3 className="mb-3 flex items-center gap-2 font-bold text-aubergine-900">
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
