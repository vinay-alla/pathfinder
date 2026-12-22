import { useState } from "react";
import { AlertTriangle, CheckCircle2, Copy, Sparkles, Wand2 } from "lucide-react";
import { useStream } from "../../../lib/stream.js";
import StreamStatus, { Cursor } from "../../../components/StreamStatus.jsx";
import { ErrorNote, LoadingButton, MockNote } from "../../../components/ui.jsx";

// Lightweight client-side copy of the server's bullet check, so flags update as you type
const WEAK = /^(responsible for|worked on|helped|assisted|involved in|participated in|did|made|handled|tasked with)\b/i;
const METRIC = /\d|\b(percent|double[d]?|triple[d]?|half)\b/i;
function issuesOf(text) {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const out = [];
  if (WEAK.test(text)) out.push("Weak opening");
  if (!METRIC.test(text)) out.push("No metric");
  if (words < 8) out.push("Too short");
  if (words > 32) out.push("Too long");
  return out;
}

export default function Rewriter({ resume, role, onReplace }) {
  const bullets = [
    ...resume.experience.flatMap((e, i) => (e.bullets || []).map((text, j) => ({ section: "experience", item: i, index: j, text, context: `${e.title} @ ${e.company}` }))),
    ...resume.projects.flatMap((p, i) => (p.bullets || []).map((text, j) => ({ section: "projects", item: i, index: j, text, context: p.name }))),
  ].filter((b) => b.text.trim());

  const weak = bullets.filter((b) => issuesOf(b.text).length);

  return (
    <div className="space-y-6">
      <FreeForm role={role} />
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-bold text-ink-900">Your resume bullets</h2>
            <p className="text-xs text-slate-500">Measurable bullet transformations based on your actual resume.</p>
          </div>
          <span className={`chip ${weak.length ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>
            {weak.length} of {bullets.length} need work
          </span>
        </div>
        {bullets.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Add bullet points to your experience or projects in the Builder tab first.</p>}
        {bullets.length > 0 && weak.length === 0 && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center text-sm text-emerald-700">
            <CheckCircle2 className="mx-auto mb-2 size-6" />
            All bullet points are high impact: action verbs, measurable results and good length.
          </div>
        )}
        {[...weak, ...bullets.filter((b) => !weak.includes(b))].map((b) => (
          <BulletRow key={`${b.section}-${b.item}-${b.index}`} b={b} role={role} onReplace={onReplace} />
        ))}
      </div>
    </div>
  );
}

function Writing({ stream, className, row, dark }) {
  const rewrites = stream.partial?.rewrites || [];
  return (
    <div className={`space-y-2 ${className}`}>
      <StreamStatus label="Rewriting" onStop={stream.stop} dark={dark} />
      {rewrites.map((r, i) => (
        <p key={i} className={`rounded-lg p-3 text-sm ${row}`}>
          {r}
          {i === rewrites.length - 1 && <Cursor />}
        </p>
      ))}
    </div>
  );
}

function BulletRow({ b, role, onReplace }) {
  const issues = issuesOf(b.text);
  const [result, setResult] = useState(null);
  const stream = useStream();
  const [error, setError] = useState("");

  const run = async () => {
    setError("");
    setResult(null);
    try {
      setResult(await stream.run("/resume/rewrite", { bullet: b.text, role, context: b.context }));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className={`rounded-xl border p-4 ${issues.length ? "border-amber-200" : "border-ink-950/10"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold text-slate-500">
            {b.section === "experience" ? "Experience" : "Project"} · {b.context}
          </div>
          <p className="mt-1 text-sm text-ink-900">{b.text}</p>
          <div className="mt-2 flex flex-wrap gap-1">
            {issues.length ? (
              issues.map((i) => (
                <span key={i} className="chip gap-1 bg-amber-50 text-amber-700">
                  <AlertTriangle className="size-3" /> {i}
                </span>
              ))
            ) : (
              <span className="chip gap-1 bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="size-3" /> High impact
              </span>
            )}
          </div>
        </div>
        <LoadingButton loading={stream.busy} loadingText="Rewriting..." className="btn-ghost text-xs" onClick={run}>
          <Wand2 className="size-4 text-ink-600" /> AI rewrite
        </LoadingButton>
      </div>
      <ErrorNote error={error} />
      {stream.busy && <Writing stream={stream} className="mt-3 border-t border-slate-100 pt-3" row="bg-ink-50/60" />}
      {result && (
        <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
          <MockNote show={result.mock} />
          {result.why && <p className="text-xs text-slate-500">{result.why}</p>}
          {result.rewrites.map((r, i) => (
            <div key={i} className="flex items-start justify-between gap-3 rounded-lg bg-ink-50/60 p-3 text-sm">
              <span>{r}</span>
              <button
                className="btn-primary shrink-0 px-3 py-1.5 text-xs"
                onClick={() => {
                  onReplace(b, r);
                  setResult(null);
                }}
              >
                Use this
              </button>
            </div>
          ))}
          <p className="text-[11px] text-slate-600">Replace any [placeholders] with your real numbers in the Builder tab.</p>
        </div>
      )}
    </div>
  );
}

function FreeForm({ role }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState(null);
  const stream = useStream();
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(-1);

  const run = async () => {
    setError("");
    setResult(null);
    try {
      setResult(await stream.run("/resume/rewrite", { bullet: text, role }));
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="rounded-2xl bg-gradient-to-br from-ink-950 to-ink-700 p-6 text-white shadow">
      <div className="flex items-center gap-2">
        <Sparkles className="size-5 text-aqua-300" />
        <h2 className="text-lg font-bold">AI Rewriter & Impact Suggester</h2>
      </div>
      <p className="mt-1 text-sm text-ink-100">Paste any bullet to turn it into an ATS-ready achievement statement.</p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input
          className="input flex-1 text-slate-800"
          placeholder="e.g. Worked on the college website using React"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && text.trim() && run()}
        />
        <LoadingButton loading={stream.busy} loadingText="Rewriting..." className="btn bg-aqua-400 text-onblaze hover:bg-aqua-300" onClick={run} disabled={!text.trim()}>
          <Wand2 className="size-4" /> Rewrite
        </LoadingButton>
      </div>
      {stream.busy && <Writing stream={stream} className="mt-4" row="bg-white/10" dark />}
      {error && <div className="mt-3"><ErrorNote error={error} /></div>}
      {result && (
        <div className="mt-4 space-y-2">
          <MockNote show={result.mock} />
          {result.rewrites.map((r, i) => (
            <div key={i} className="flex items-start justify-between gap-3 rounded-lg bg-white/10 p-3 text-sm">
              <span>{r}</span>
              <button
                className="shrink-0 rounded-lg p-1 hover:bg-white/10"
                aria-label="Copy"
                onClick={() => {
                  navigator.clipboard?.writeText(r);
                  setCopied(i);
                  setTimeout(() => setCopied(-1), 1500);
                }}
              >
                {copied === i ? <CheckCircle2 className="size-4 text-emerald-300" /> : <Copy className="size-4" />}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
