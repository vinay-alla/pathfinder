import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Clock, IndianRupee, Plus, Search, Sparkles } from "lucide-react";
import { COMPANY_GROUPS, INTEREST_GROUPS, LEVELS, PACKAGE_PRESETS, ROLES, WEEKDAYS, fmtTime, windowMinutes } from "../lib/constants.js";
import { useAuth } from "../lib/auth.jsx";
import { ErrorNote } from "../components/ui.jsx";
import { saveOnboarding } from "../lib/onboarding.js";

const STEPS = ["Welcome", "Interests", "Level", "Goal", "Roadmap", "Login"];

export default function Onboarding() {
  const navigate = useNavigate();
  const { user, updateProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [data, setData] = useState({
    interests: [],
    level: "beginner",
    targetRole: "Full Stack Developer",
    dreamCompany: "",
    expectedPackage: { min: 5, max: 8 },
    studyWindow: { start: "19:00", end: "21:00", days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] },
    studyHours: 2,
  });
  const set = (patch) => setData((d) => ({ ...d, ...patch }));
  // Study hours/day always follow the chosen time window
  const setWindow = (patch) =>
    setData((d) => {
      const studyWindow = { ...d.studyWindow, ...patch };
      return { ...d, studyWindow, studyHours: Math.round((windowMinutes(studyWindow.start, studyWindow.end) / 60) * 2) / 2 || 0.5 };
    });

  const next = async () => {
    if (step < 4) return setStep((s) => s + 1);
    const profile = { ...data, onboarded: true };
    if (user) {
      setError("");
      try {
        await updateProfile(profile);
        navigate("/app");
      } catch (e) {
        setError(e.message);
      }
    } else {
      saveOnboarding(profile);
      navigate("/login?mode=signup");
    }
  };
  const pkgOk = data.expectedPackage.min > 0 && data.expectedPackage.max >= data.expectedPackage.min;
  const canContinue = (step !== 1 || data.interests.length > 0) && (step !== 3 || (data.targetRole && pkgOk)) && (step !== 4 || data.studyWindow.days.length > 0);

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-ink-50/60 to-white">
      {/* Stepper */}
      <div className="border-b border-ink-950/10 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 overflow-x-auto px-6 py-4">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
              <span
                className={`grid size-5 place-items-center rounded-full text-[10px] ${
                  i < step ? "bg-ink-900 text-white" : i === step ? "bg-ink-600 text-white" : "bg-slate-200 text-slate-500"
                }`}
              >
                {i < step ? <Check className="size-3" /> : i + 1}
              </span>
              <span className={i <= step ? "text-ink-900" : "text-slate-500"}>{s}</span>
            </div>
          ))}
        </div>
        <div className="h-1 bg-slate-100">
          <div className="h-full bg-ink-600 transition-all" style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} />
        </div>
      </div>

      <div className={`mx-auto w-full flex-1 px-6 py-12 ${[1, 3, 4].includes(step) ? "max-w-4xl" : "max-w-2xl"}`}>
        <p className="mb-2 text-center text-xs font-bold tracking-wider text-ink-600 uppercase">
          Step {step + 1} · {STEPS[step]}
        </p>

        {step === 0 && (
          <Section title="Welcome to Pathfinder 👋" subtitle="Answer a few quick questions and our AI will build a placement plan just for you.">
            <div className="card text-center">
              <Sparkles className="mx-auto mb-3 size-10 text-ink-600" />
              <p className="text-slate-600">It takes less than a minute. You can change everything later.</p>
            </div>
          </Section>
        )}

        {step === 1 && (
          <Section title="What are you interested in?" subtitle="Pick every area you'd enjoy working in. We use this to suggest roles, projects and learning paths.">
            <div className="space-y-6">
              {INTEREST_GROUPS.map((g) => (
                <div key={g.group}>
                  <div className="label">{g.group}</div>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {g.items.map(([name, desc]) => {
                      const on = data.interests.includes(name);
                      return (
                        <button
                          key={name}
                          aria-pressed={on}
                          onClick={() => set({ interests: on ? data.interests.filter((x) => x !== name) : [...data.interests, name] })}
                          className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                            on ? "border-brand-500 bg-blue-50 ring-2 ring-brand-500/20" : "border-slate-200 bg-white hover:border-slate-300"
                          }`}
                        >
                          <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-md border ${on ? "border-brand-500 bg-brand-500 text-white" : "border-slate-300"}`}>
                            {on && <Check className="size-3.5" />}
                          </span>
                          <span>
                            <span className="block text-sm font-semibold text-navy-900">{name}</span>
                            <span className="block text-xs leading-snug text-slate-500">{desc}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <p className="text-center text-sm text-slate-500" role="status">
                {data.interests.length ? `${data.interests.length} selected` : "Select at least one to continue"}
              </p>
            </div>
          </Section>
        )}

        {step === 2 && (
          <Section title="What's your current skill level?" subtitle="Pathfinder AI will calibrate roadmap depth and course recommendations based on your selection.">
            <div className="space-y-3">
              {LEVELS.map((l) => (
                <button
                  key={l.id}
                  onClick={() => set({ level: l.id })}
                  className={`card flex w-full items-center justify-between text-left transition ${
                    data.level === l.id ? "border-aqua-500 ring-2 ring-aqua-400/30" : "hover:border-slate-300"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 font-semibold text-ink-900">
                      {l.title} <span className="chip bg-ink-50 text-ink-700">{l.tag}</span>
                    </div>
                    <div className="mt-1 text-sm text-slate-500">{l.desc}</div>
                  </div>
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${
                      data.level === l.id ? "border-ink-900 bg-ink-900 text-white" : "border-slate-300"
                    }`}
                  >
                    {data.level === l.id && <Check className="size-3.5" />}
                  </span>
                </button>
              ))}
            </div>
          </Section>
        )}

        {step === 3 && <GoalStep data={data} set={set} />}

        {step === 4 && <StudyStep data={data} setWindow={setWindow} />}

        <div className="mt-6"><ErrorNote error={error} /></div>
        <div className="mt-4 flex items-center justify-between">
          <button className="btn-ghost" onClick={() => (step === 0 ? navigate("/") : setStep(step - 1))}>
            <ArrowLeft className="size-4" /> Back
          </button>
          <button className="btn-primary px-6" disabled={!canContinue} onClick={next}>
            {step === 4 ? (user ? "Finish" : "Create account") : "Continue"} <ArrowRight className="size-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function Section({ title, subtitle, children }) {
  return (
    <div>
      <h1 className="text-center text-3xl font-extrabold text-ink-900">{title}</h1>
      <p className="mx-auto mt-2 mb-8 max-w-md text-center text-sm text-slate-500">{subtitle}</p>
      {children}
    </div>
  );
}

function GoalStep({ data, set }) {
  const [roleQuery, setRoleQuery] = useState("");
  const [companyQuery, setCompanyQuery] = useState("");
  const [customRole, setCustomRole] = useState("");
  const [customCompany, setCustomCompany] = useState("");
  const roles = ROLES.filter((r) => r.toLowerCase().includes(roleQuery.toLowerCase()));
  const pkg = data.expectedPackage;
  const setPkg = (patch) => set({ expectedPackage: { ...pkg, ...patch } });

  return (
    <Section title="What's your career goal?" subtitle="Choose a target role, a dream company and the package you're aiming for.">
      <div className="space-y-6">
        {/* Target role */}
        <div className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="label mb-0">Target role</span>
            <label className="relative w-full sm:w-64">
              <span className="sr-only">Search roles</span>
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input className="input py-2 pl-9" placeholder="Search roles" value={roleQuery} onChange={(e) => setRoleQuery(e.target.value)} />
            </label>
          </div>
          <div className="grid max-h-72 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {roles.map((r) => (
              <button
                key={r}
                aria-pressed={data.targetRole === r}
                onClick={() => set({ targetRole: r })}
                className={`rounded-xl border px-3 py-2 text-left text-sm ${data.targetRole === r ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200 hover:bg-slate-50"}`}
              >
                {r}
              </button>
            ))}
            {roles.length === 0 && <p className="text-sm text-slate-500">No match. Add it below.</p>}
          </div>
          <div className="flex gap-2">
            <input className="input" aria-label="Other role" placeholder="Other role (type your own)" value={customRole} onChange={(e) => setCustomRole(e.target.value)} />
            <button className="btn-ghost shrink-0" disabled={!customRole.trim()} onClick={() => (set({ targetRole: customRole.trim() }), setCustomRole(""))}>
              <Plus className="size-4" /> Use
            </button>
          </div>
          {!ROLES.includes(data.targetRole) && data.targetRole && (
            <p className="text-sm text-slate-600">
              Selected: <b className="text-navy-900">{data.targetRole}</b>
            </p>
          )}
        </div>

        {/* Dream company */}
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="label mb-0">Dream company (optional)</span>
            <label className="relative w-full sm:w-64">
              <span className="sr-only">Search companies</span>
              <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input className="input py-2 pl-9" placeholder="Search companies" value={companyQuery} onChange={(e) => setCompanyQuery(e.target.value)} />
            </label>
          </div>
          {COMPANY_GROUPS.map((g) => {
            const list = g.companies.filter((c) => c.toLowerCase().includes(companyQuery.toLowerCase()));
            if (!list.length) return null;
            return (
              <div key={g.group}>
                <div className="mb-1.5 text-xs font-semibold text-slate-500">{g.group}</div>
                <div className="flex flex-wrap gap-2">
                  {list.map((c) => (
                    <button
                      key={c}
                      aria-pressed={data.dreamCompany === c}
                      onClick={() => set({ dreamCompany: data.dreamCompany === c ? "" : c })}
                      className={`rounded-full border px-3 py-1.5 text-sm ${data.dreamCompany === c ? "border-brand-500 bg-brand-500 text-white" : "border-slate-200 hover:bg-slate-50"}`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
          <div className="flex gap-2">
            <input className="input" aria-label="Another company" placeholder="Another company" value={customCompany} onChange={(e) => setCustomCompany(e.target.value)} />
            <button className="btn-ghost shrink-0" disabled={!customCompany.trim()} onClick={() => (set({ dreamCompany: customCompany.trim() }), setCustomCompany(""))}>
              <Plus className="size-4" /> Add
            </button>
          </div>
          {data.dreamCompany && (
            <p className="text-sm text-slate-600">
              Dream company: <b className="text-navy-900">{data.dreamCompany}</b>
            </p>
          )}
        </div>

        {/* Expected package */}
        <div className="card space-y-4">
          <span className="label mb-0 flex items-center gap-1">
            <IndianRupee className="size-3.5" /> Expected package (CTC, lakhs per annum)
          </span>
          <div className="flex flex-wrap gap-2">
            {PACKAGE_PRESETS.map(([min, max]) => {
              const on = pkg.min === min && pkg.max === max;
              return (
                <button
                  key={min}
                  aria-pressed={on}
                  onClick={() => setPkg({ min, max })}
                  className={`rounded-full border px-3 py-1.5 text-sm ${on ? "border-brand-500 bg-brand-500 text-white" : "border-slate-200 hover:bg-slate-50"}`}
                >
                  ₹{min}–{max} LPA
                </button>
              );
            })}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="label">Minimum (LPA)</span>
              <input className="input" type="number" min="1" max="200" step="0.5" value={pkg.min} onChange={(e) => setPkg({ min: Number(e.target.value) })} />
            </label>
            <label className="block">
              <span className="label">Maximum (LPA)</span>
              <input className="input" type="number" min="1" max="200" step="0.5" value={pkg.max} onChange={(e) => setPkg({ max: Number(e.target.value) })} />
            </label>
          </div>
          {pkg.max < pkg.min && <p className="text-sm text-red-600">Maximum should be at least the minimum.</p>}
        </div>
      </div>
    </Section>
  );
}

const SLOTS = [
  ["Early morning", "06:00", "08:00"],
  ["Morning", "09:00", "11:00"],
  ["Afternoon", "14:00", "16:00"],
  ["Evening", "19:00", "21:00"],
  ["Night", "21:00", "23:30"],
];

function StudyStep({ data, setWindow }) {
  const w = data.studyWindow;
  const minutes = windowMinutes(w.start, w.end);
  const perWeek = ((minutes / 60) * w.days.length).toFixed(1);
  return (
    <Section title="When will you study?" subtitle="Pick your daily study time. We'll pace your roadmap around it.">
      <div className="space-y-6">
        <div className="card space-y-4">
          <span className="label mb-0 flex items-center gap-1">
            <Clock className="size-3.5" /> Quick slots
          </span>
          <div className="flex flex-wrap gap-2">
            {SLOTS.map(([name, start, end]) => {
              const on = w.start === start && w.end === end;
              return (
                <button
                  key={name}
                  aria-pressed={on}
                  onClick={() => setWindow({ start, end })}
                  className={`rounded-xl border px-3 py-2 text-left text-sm ${on ? "border-brand-500 bg-blue-50 ring-2 ring-brand-500/20" : "border-slate-200 hover:bg-slate-50"}`}
                >
                  <span className="block font-semibold text-navy-900">{name}</span>
                  <span className="block text-xs text-slate-500">
                    {fmtTime(start)} – {fmtTime(end)}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="label">From</span>
              <input className="input" type="time" value={w.start} onChange={(e) => setWindow({ start: e.target.value })} />
            </label>
            <label className="block">
              <span className="label">To</span>
              <input className="input" type="time" value={w.end} onChange={(e) => setWindow({ end: e.target.value })} />
            </label>
          </div>
          <div>
            <span className="label">Study days</span>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((d) => {
                const on = w.days.includes(d);
                return (
                  <button
                    key={d}
                    aria-pressed={on}
                    aria-label={d}
                    onClick={() => setWindow({ days: on ? w.days.filter((x) => x !== d) : WEEKDAYS.filter((x) => x === d || w.days.includes(x)) })}
                    className={`size-11 rounded-full border text-sm font-semibold ${on ? "border-navy-900 bg-navy-900 text-white" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
                  >
                    {d.slice(0, 2)}
                  </button>
                );
              })}
            </div>
            {w.days.length === 0 && <p className="mt-2 text-sm text-red-600">Pick at least one day.</p>}
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-navy-950 via-navy-900 to-brand-600 p-5 text-white">
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Daily window" value={`${fmtTime(w.start)} – ${fmtTime(w.end)}`} />
            <Stat label="Per day" value={`${(minutes / 60).toFixed(1)} hrs`} />
            <Stat label="Per week" value={`${perWeek} hrs · ${w.days.length} days`} />
          </div>
          <p className="mt-4 text-sm text-blue-100">
            We'll build a <b className="text-white">{data.level}</b> roadmap for <b className="text-white">{data.targetRole}</b>
            {data.dreamCompany && (
              <>
                {" "}
                tuned for <b className="text-white">{data.dreamCompany}</b>
              </>
            )}
            , targeting <b className="text-white">₹{data.expectedPackage.min}–{data.expectedPackage.max} LPA</b>.
          </p>
        </div>
      </div>
    </Section>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <div className="text-[10px] font-semibold tracking-wider text-blue-200 uppercase">{label}</div>
      <div className="mt-1 font-bold">{value}</div>
    </div>
  );
}
