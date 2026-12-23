import { useCallback, useEffect, useState } from "react";
import { Building2, CheckCircle2, CircleHelp, IndianRupee, ListChecks, XCircle } from "lucide-react";
import { api, post } from "../../../lib/api.js";
import { ErrorNote, Loading, LoadingButton, ProgressBar, Ring } from "../../../components/ui.jsx";

const VERDICT = {
  "Ready to apply": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Almost there": "bg-amber-50 text-amber-700 border-amber-200",
  "Not ready yet": "bg-red-50 text-red-700 border-red-200",
};

/** How ready the student is to apply to a specific company, out of 100. */
export default function CompanyReadiness() {
  const [companies, setCompanies] = useState([]);
  const [company, setCompany] = useState("");
  const [report, setReport] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const check = async (name) => {
    setBusy(true);
    setError("");
    try {
      setReport(await post("/resume/readiness", { company: name }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const load = useCallback(() => {
    return api("/resume/companies")
      .then((d) => {
        const first = d.dreamCompany || d.companies[0];
        setCompanies(d.companies.includes(first) ? d.companies : [first, ...d.companies]);
        setCompany(first);
        return post("/resume/readiness", { company: first });
      })
      .then(setReport)
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="card space-y-4">
        <div className="flex items-center gap-2">
          <Building2 className="size-5 text-ink-600" />
          <h2 className="font-bold text-ink-900">Company readiness check</h2>
        </div>
        <p className="text-sm text-slate-600">
          Combines your resume match with that company's keywords, DSA progress, mock interviews, projects and CGPA cutoff into one readiness score out of 100.
        </p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block min-w-56">
            <span className="label">Company</span>
            <select className="input" value={company} onChange={(e) => setCompany(e.target.value)}>
              {companies.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <LoadingButton loading={busy} loadingText="Checking..." className="btn-accent" onClick={() => check(company)}>
            <ListChecks className="size-4" /> Check readiness
          </LoadingButton>
        </div>
        <ErrorNote error={error} onRetry={company && report ? () => check(company) : () => (setError(""), load())} />
        {!report && !error && <Loading className="h-40" />}
      </div>

      {report && (
        <>
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="card flex flex-col items-center justify-center text-center">
              <span className="label">{report.company.name} readiness</span>
              <Ring value={report.score} size={150} label="/ 100" />
              <span className={`mt-3 rounded-full border px-3 py-1 text-sm font-semibold ${VERDICT[report.verdict]}`}>{report.verdict}</span>
              <span className="mt-2 text-xs text-slate-500">
                {report.company.group} · for {report.role}
              </span>
            </div>
            <div className="card space-y-4 lg:col-span-2">
              <h3 className="font-bold text-ink-900">Where your points come from</h3>
              {report.parts.map((p) => (
                <div key={p.id}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{p.label}</span>
                    <span className="font-semibold text-ink-900">
                      {p.points} / {p.weight}
                    </span>
                  </div>
                  <ProgressBar value={p.score} color={p.score >= 70 ? "bg-emerald-500" : p.score >= 45 ? "bg-amber-500" : "bg-red-500"} />
                  <div className="mt-1 text-xs text-slate-500">{p.detail}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="card space-y-3">
              <h3 className="font-bold text-ink-900">Eligibility filters</h3>
              {report.gates.map((g) => (
                <div key={g.label} className="flex items-center gap-2 text-sm">
                  {g.unknown ? <CircleHelp className="size-4 text-slate-400" /> : g.ok ? <CheckCircle2 className="size-4 text-emerald-500" /> : <XCircle className="size-4 text-red-500" />}
                  {g.label}
                  {g.unknown && <span className="text-xs text-slate-500">(add CGPA to your resume)</span>}
                </div>
              ))}
              <h3 className="pt-2 font-bold text-ink-900">Hiring process</h3>
              <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-600">
                {report.company.rounds.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ol>
              {report.company.package && (
                <div className="rounded-xl bg-slate-50 p-3 text-sm">
                  <div className="flex items-center gap-1 font-semibold text-navy-900">
                    <IndianRupee className="size-4" /> Typical fresher package: ₹{report.company.package.min}–{report.company.package.max} LPA
                  </div>
                  {report.packageNote && <div className="mt-1 text-xs text-slate-600">{report.packageNote}</div>}
                  <div className="mt-1 text-[11px] text-slate-600">Approximate public figures; varies by role, location and year.</div>
                </div>
              )}
            </div>
            <div className="card space-y-3">
              <h3 className="font-bold text-ink-900">What to fix before applying</h3>
              {report.fixes.length ? (
                <ol className="list-decimal space-y-2 pl-5 text-sm text-slate-700">
                  {report.fixes.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-emerald-700">Nothing major. Apply, and keep practising.</p>
              )}
              {report.missingKeywords.length > 0 && (
                <div>
                  <div className="label">Keywords {report.company.name} looks for that your resume lacks</div>
                  <div className="flex flex-wrap gap-1.5">
                    {report.missingKeywords.map((k) => (
                      <span key={k} className="chip bg-red-50 text-red-700">
                        {k}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
