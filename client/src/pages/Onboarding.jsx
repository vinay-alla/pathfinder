import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, ArrowRight, Check, Sparkles } from "lucide-react";
import { COMPANIES, INTERESTS, LEVELS, ROLES } from "../lib/constants.js";
import { useAuth } from "../lib/auth.jsx";
import { saveOnboarding } from "../lib/onboarding.js";

const STEPS = ["Welcome", "Interests", "Level", "Goal", "Roadmap", "Login"];

export default function Onboarding() {
  const navigate = useNavigate();
  const { user, updateProfile } = useAuth();
  const [step, setStep] = useState(0);
  const [data, setData] = useState({
    interests: [],
    level: "beginner",
    targetRole: "Full Stack Developer",
    dreamCompany: "",
    studyHours: 2,
  });
  const set = (patch) => setData((d) => ({ ...d, ...patch }));

  const next = async () => {
    if (step < 4) return setStep((s) => s + 1);
    const profile = { ...data, onboarded: true };
    if (user) {
      await updateProfile(profile);
      navigate("/app");
    } else {
      saveOnboarding(profile);
      navigate("/login?mode=signup");
    }
  };
  const canContinue = step !== 1 || data.interests.length > 0;

  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-b from-aubergine-50/60 to-white">
      {/* Stepper */}
      <div className="border-b border-aubergine-950/10 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-2 overflow-x-auto px-6 py-4">
          {STEPS.map((s, i) => (
            <div key={s} className="flex items-center gap-1.5 text-xs font-medium whitespace-nowrap">
              <span
                className={`grid size-5 place-items-center rounded-full text-[10px] ${
                  i < step ? "bg-aubergine-900 text-white" : i === step ? "bg-aubergine-600 text-white" : "bg-slate-200 text-slate-500"
                }`}
              >
                {i < step ? <Check className="size-3" /> : i + 1}
              </span>
              <span className={i <= step ? "text-aubergine-900" : "text-slate-500"}>{s}</span>
            </div>
          ))}
        </div>
        <div className="h-1 bg-slate-100">
          <div className="h-full bg-aubergine-600 transition-all" style={{ width: `${(step / (STEPS.length - 1)) * 100}%` }} />
        </div>
      </div>

      <div className="mx-auto w-full max-w-2xl flex-1 px-6 py-12">
        <p className="mb-2 text-center text-xs font-bold tracking-wider text-aubergine-600 uppercase">
          Step {step + 1} · {STEPS[step]}
        </p>

        {step === 0 && (
          <Section title="Welcome to Pathfinder 👋" subtitle="Answer a few quick questions and our AI will build a placement plan just for you.">
            <div className="card text-center">
              <Sparkles className="mx-auto mb-3 size-10 text-aubergine-600" />
              <p className="text-slate-600">It takes less than a minute. You can change everything later.</p>
            </div>
          </Section>
        )}

        {step === 1 && (
          <Section title="What are you interested in?" subtitle="Pick one or more areas.">
            <div className="flex flex-wrap justify-center gap-2">
              {INTERESTS.map((i) => {
                const on = data.interests.includes(i);
                return (
                  <button
                    key={i}
                    onClick={() => set({ interests: on ? data.interests.filter((x) => x !== i) : [...data.interests, i] })}
                    className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                      on ? "border-marigold-500 bg-aubergine-600 text-white" : "border-aubergine-950/10 bg-white hover:border-marigold-500"
                    }`}
                  >
                    {i}
                  </button>
                );
              })}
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
                    data.level === l.id ? "border-marigold-500 ring-2 ring-marigold-400/30" : "hover:border-slate-300"
                  }`}
                >
                  <div>
                    <div className="flex items-center gap-2 font-semibold text-aubergine-900">
                      {l.title} <span className="chip bg-aubergine-50 text-aubergine-700">{l.tag}</span>
                    </div>
                    <div className="mt-1 text-sm text-slate-500">{l.desc}</div>
                  </div>
                  <span
                    className={`grid size-6 shrink-0 place-items-center rounded-full border-2 ${
                      data.level === l.id ? "border-aubergine-900 bg-aubergine-900 text-white" : "border-slate-300"
                    }`}
                  >
                    {data.level === l.id && <Check className="size-3.5" />}
                  </span>
                </button>
              ))}
            </div>
          </Section>
        )}

        {step === 3 && (
          <Section title="What's your career goal?" subtitle="Choose a target role and, optionally, a dream company.">
            <div className="card space-y-5">
              <div>
                <span className="label">Target role</span>
                <div className="grid gap-2 sm:grid-cols-2">
                  {ROLES.map((r) => (
                    <button
                      key={r}
                      onClick={() => set({ targetRole: r })}
                      className={`rounded-xl border px-3 py-2 text-left text-sm ${
                        data.targetRole === r ? "border-aubergine-900 bg-aubergine-900 text-white" : "border-aubergine-950/10 hover:bg-aubergine-50/60"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <span className="label">Dream company (optional)</span>
                <div className="flex flex-wrap gap-2">
                  {COMPANIES.map((c) => (
                    <button
                      key={c}
                      onClick={() => set({ dreamCompany: data.dreamCompany === c ? "" : c })}
                      className={`rounded-full border px-3 py-1.5 text-sm ${
                        data.dreamCompany === c ? "border-marigold-500 bg-aubergine-600 text-white" : "border-aubergine-950/10 hover:bg-aubergine-50/60"
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Section>
        )}

        {step === 4 && (
          <Section title="Your roadmap settings" subtitle="How much time can you study each day?">
            <div className="card space-y-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-aubergine-900">Study hours / day</span>
                <span className="chip bg-aubergine-50 text-aubergine-700">{data.studyHours} hrs</span>
              </div>
              <input
                type="range"
                min="0.5"
                max="8"
                step="0.5"
                value={data.studyHours}
                onChange={(e) => set({ studyHours: Number(e.target.value) })}
                className="w-full accent-aubergine-600"
              />
              <div className="rounded-xl bg-white/50 p-4 text-sm text-slate-600">
                We'll build a <b>{data.level}</b> roadmap for <b>{data.targetRole}</b>
                {data.dreamCompany && (
                  <>
                    {" "}
                    tuned for <b>{data.dreamCompany}</b>
                  </>
                )}{" "}
                once you create your account.
              </div>
            </div>
          </Section>
        )}

        <div className="mt-10 flex items-center justify-between">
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
      <h1 className="text-center text-3xl font-extrabold text-aubergine-900">{title}</h1>
      <p className="mx-auto mt-2 mb-8 max-w-md text-center text-sm text-slate-500">{subtitle}</p>
      {children}
    </div>
  );
}
