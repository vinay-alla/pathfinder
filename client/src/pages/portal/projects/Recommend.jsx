import { useState } from "react";
import { ChevronDown, Clock, Flag, Layers, Plus, Sparkles } from "lucide-react";
import { post } from "../../../lib/api.js";
import { LANGUAGES } from "../../../lib/constants.js";
import { ErrorNote, LoadingButton, MockNote, Select } from "../../../components/ui.jsx";

export const DIFF_CHIP = {
  Beginner: "bg-emerald-50 text-emerald-700",
  Intermediate: "bg-amber-50 text-amber-700",
  Advanced: "bg-red-50 text-red-600",
};

export default function Recommend({ options, recs, setRecs, onStart }) {
  const [form, setForm] = useState({ stack: options.stacks[0], language: "TypeScript", domain: options.domains[0], difficulty: "Intermediate", keywords: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const generate = async () => {
    setLoading(true);
    setError("");
    try {
      setRecs(await post("/projects/recommend", form));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 font-bold text-navy-900">
              <Sparkles className="size-5 text-brand-500" /> AI Project Recommendation Engine
            </h2>
            <p className="text-xs text-slate-500">Pick your stack, language, domain and difficulty to get 3-4 genuinely distinct project ideas.</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Select label="Technology stack" value={form.stack} onChange={set("stack")} options={options.stacks} />
          <Select label="Programming language" value={form.language} onChange={set("language")} options={[...new Set([...LANGUAGES, "Dart", "Rust", "Kotlin"])]} />
          <Select label="Domain" value={form.domain} onChange={set("domain")} options={options.domains} />
          <Select label="Difficulty" value={form.difficulty} onChange={set("difficulty")} options={options.difficulties} />
          <label className="block">
            <span className="label">Search keywords</span>
            <input className="input" placeholder="e.g. Scheduling, OAuth" value={form.keywords} onChange={(e) => set("keywords")(e.target.value)} />
          </label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-400">Each idea comes with milestones you can check off. Starting one adds it to your library below.</p>
          <LoadingButton loading={loading} loadingText="Analyzing & generating..." onClick={generate}>
            <Sparkles className="size-4" /> Generate recommendations
          </LoadingButton>
        </div>
        <ErrorNote error={error} />
      </div>

      {recs && (
        <>
          <MockNote show={recs.mock} />
          <div className="grid gap-4 lg:grid-cols-2">
            {recs.recommendations.map((r) => (
              <RecCard key={r.title} r={r} onStart={onStart} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function RecCard({ r, onStart }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const start = async () => {
    setBusy(true);
    setError("");
    try {
      await onStart(r);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card flex flex-col gap-3">
      <div className="flex flex-wrap gap-1.5">
        <span className={`chip ${DIFF_CHIP[r.difficulty]}`}>{r.difficulty}</span>
        <span className="chip bg-blue-50 text-brand-600">Domain: {r.domain}</span>
        <span className="chip gap-1 bg-slate-100 text-slate-600">
          <Clock className="size-3" /> ~{r.estimatedHours} hrs
        </span>
      </div>
      <h3 className="text-lg font-bold text-navy-900">{r.title}</h3>
      <p className="text-sm text-slate-600">{r.summary}</p>
      <div className="flex flex-wrap gap-1.5">
        {r.techTags.map((t) => (
          <span key={t} className="chip border border-slate-200 text-slate-600">
            {t}
          </span>
        ))}
      </div>
      <button className="flex items-center gap-1 text-left text-xs font-semibold text-brand-500" onClick={() => setOpen(!open)}>
        <ChevronDown className={`size-4 transition ${open ? "rotate-180" : ""}`} /> {open ? "Hide" : "Preview"} features & {r.milestones.length} milestones
      </button>
      {open && (
        <div className="grid gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
          <div>
            <div className="label flex items-center gap-1">
              <Layers className="size-3.5" /> Key features
            </div>
            <ul className="list-disc space-y-1 pl-5 text-slate-600">
              {r.features.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </div>
          <div>
            <div className="label flex items-center gap-1">
              <Flag className="size-3.5" /> Milestones
            </div>
            <ol className="space-y-1 text-slate-600">
              {r.milestones.map((m) => <li key={m.title}>{m.title}</li>)}
            </ol>
          </div>
        </div>
      )}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
        <div className="flex flex-wrap gap-1 text-[11px] text-slate-500">
          Proves:
          {r.skills.slice(0, 4).map((s) => (
            <b key={s} className="text-navy-900">
              {s}
            </b>
          ))}
        </div>
        <LoadingButton loading={busy} loadingText="Adding..." className="btn-blue py-2 text-xs" onClick={start}>
          <Plus className="size-4" /> Start this project
        </LoadingButton>
      </div>
      <ErrorNote error={error} />
    </div>
  );
}
