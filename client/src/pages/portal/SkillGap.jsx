import { useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, ArrowRight, Building2, CheckCircle2, Clock, Gauge, Sparkles, Target, TrendingUp } from "lucide-react";
import { post } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import { COMPANIES, ROLES } from "../../lib/constants.js";
import { ErrorNote, LoadingButton, MockNote, PageHeader, ProgressBar, Ring } from "../../components/ui.jsx";

const PRIORITY = {
  high: "bg-red-50 text-red-600 border-red-200",
  medium: "bg-amber-50 text-amber-700 border-amber-200",
  low: "bg-white/50 text-slate-600 border-aubergine-950/10",
};

export default function SkillGap() {
  const { user, setUser } = useAuth();
  const [role, setRole] = useState(user.targetRole || ROLES[0]);
  const [company, setCompany] = useState(user.dreamCompany || "");
  const [resumeText, setResumeText] = useState("");
  const [result, setResult] = useState(user.skillGap || null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const analyze = async () => {
    setLoading(true);
    setError("");
    try {
      const r = await post("/ai/skill-gap", { role, company, resumeText });
      setResult(r);
      setUser({ ...user, targetRole: role, dreamCompany: company, skillGap: r });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader tag="Skill Gap Engine" title="Find your skill gaps" subtitle="Select your target role and dream company to get a company-weighted skill analysis." />

      <div className="card space-y-5">
        <div className="flex items-center gap-2">
          <Target className="size-5 text-aubergine-600" />
          <h2 className="font-bold text-aubergine-900">Choose your goal</h2>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <div>
            <span className="label">Target role</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {ROLES.map((r) => (
                <button
                  key={r}
                  onClick={() => setRole(r)}
                  className={`rounded-xl border px-3 py-2 text-left text-sm ${role === r ? "border-aubergine-900 bg-aubergine-900 text-white" : "border-aubergine-950/10 hover:bg-aubergine-50/60"}`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Dream company (optional)</span>
            <div className="grid gap-2 sm:grid-cols-2">
              {COMPANIES.map((c) => (
                <button
                  key={c}
                  onClick={() => setCompany(company === c ? "" : c)}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-sm ${
                    company === c ? "border-aubergine-900 bg-aubergine-900 text-white" : "border-aubergine-950/10 hover:bg-aubergine-50/60"
                  }`}
                >
                  <Building2 className="size-3.5" /> {c}
                </button>
              ))}
            </div>
            <label className="mt-4 block">
              <span className="label">Resume text / profile summary (optional)</span>
              <textarea
                className="input h-28 resize-none"
                placeholder="Paste your resume skills, projects, certifications..."
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
              />
            </label>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-aubergine-50 px-4 py-3 text-sm text-aubergine-900">
          <span>
            <Sparkles className="mr-1 inline size-4 text-aubergine-600" /> Skill priorities will be customized for{" "}
            <b>{company ? `${company} ` : ""}{role}</b>.
          </span>
          <LoadingButton loading={loading} loadingText="Analyzing..." onClick={analyze}>
            Analyze skill gap <ArrowRight className="size-4" />
          </LoadingButton>
        </div>
        <ErrorNote error={error} />
      </div>

      {result && (
        <>
          <MockNote show={result._mock} />
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="card flex flex-col items-center justify-center text-center">
              <span className="label">Placement readiness</span>
              <Ring value={result.readiness} size={150} label="/ 100" />
              <p className="mt-3 text-xs text-slate-500">
                {result.role}
                {result.company ? ` @ ${result.company}` : ""}
              </p>
            </div>
            <div className="card lg:col-span-2">
              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <h3 className="label flex items-center gap-1 text-emerald-600!">
                    <CheckCircle2 className="size-3.5" /> Strongest skills
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {result.strongSkills?.length ? (
                      result.strongSkills.map((s) => (
                        <span key={s} className="chip border border-emerald-200 bg-emerald-50 text-emerald-700">
                          {s}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500 italic">No verified skills yet</span>
                    )}
                  </div>
                </div>
                <div>
                  <h3 className="label flex items-center gap-1 text-red-500!">
                    <AlertTriangle className="size-3.5" /> Missing priority skills
                  </h3>
                  <div className="space-y-2">
                    {result.missingSkills?.map((m) => (
                      <div key={m.skill} className={`rounded-lg border px-3 py-2 text-xs ${PRIORITY[m.priority] || PRIORITY.low}`}>
                        <b>{m.skill}</b> <span className="uppercase opacity-70">· {m.priority}</span>
                        <div className="opacity-80">{m.why}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-5 rounded-xl bg-white/50 p-4 text-sm text-slate-600">
                <b className="text-aubergine-900">Engine rationale: </b>
                {result.summary}
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {result.nextAction && (
              <div className="rounded-2xl bg-gradient-to-br from-aubergine-900 to-aubergine-700 p-6 text-white shadow">
                <span className="chip bg-marigold-400 text-aubergine-950">NEXT BEST LEARNING ACTION</span>
                <h3 className="mt-4 text-2xl font-extrabold">{result.nextAction.title}</h3>
                <div className="mt-3 flex flex-wrap gap-2 text-xs">
                  <span className="chip gap-1 bg-white/10">
                    <Clock className="size-3" /> {result.nextAction.minutes} min
                  </span>
                  <span className="chip gap-1 bg-white/10">
                    <Gauge className="size-3" /> {result.nextAction.difficulty}
                  </span>
                </div>
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl bg-white/10 p-3 text-sm">
                    <div className="text-[10px] font-bold text-marigold-300 uppercase">Mini project</div>
                    {result.nextAction.miniProject}
                  </div>
                  <div className="rounded-xl bg-white/10 p-3 text-sm">
                    <div className="text-[10px] font-bold text-marigold-300 uppercase">Practice quiz</div>
                    {result.nextAction.quiz}
                  </div>
                </div>
                <Link to="/app/roadmap" className="btn mt-5 w-full bg-marigold-400 text-aubergine-950 hover:bg-marigold-300">
                  Build my roadmap <ArrowRight className="size-4" />
                </Link>
              </div>
            )}

            <div className="card">
              <h3 className="mb-4 flex items-center gap-2 font-bold text-aubergine-900">
                <TrendingUp className="size-5 text-aubergine-600" /> Industry demand
              </h3>
              <div className="space-y-3">
                {result.industryDemand?.map((s) => (
                  <div key={s.skill}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{s.skill}</span>
                      <span className="font-semibold text-aubergine-900">{s.demand}%</span>
                    </div>
                    <ProgressBar value={s.demand} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
