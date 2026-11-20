import { useMemo, useState } from "react";
import { CheckCircle2, ChevronLeft, Circle, Lightbulb, Play, RotateCcw, Search, Shuffle, XCircle } from "lucide-react";
import { PROBLEMS, PROBLEM_TOPICS } from "../../../lib/problemBank.js";
import { runTests } from "../../../lib/runCode.js";
import { DIFF_CHIP } from "../../../lib/constants.js";
import { LoadingButton } from "../../../components/ui.jsx";

const KEY = "pf_problem_bank";
const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || { solved: {}, code: {} };
  } catch {
    return { solved: {}, code: {} };
  }
};
const save = (s) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* progress just won't persist */
  }
};
const chip = (d) => DIFF_CHIP?.[d] || { Easy: "bg-emerald-50 text-emerald-700", Medium: "bg-amber-50 text-amber-700", Hard: "bg-red-50 text-red-600" }[d];

export default function ProblemBank() {
  const [progress, setProgress] = useState(load);
  const [filter, setFilter] = useState({ q: "", topic: "All", difficulty: "All", status: "All" });
  const [openId, setOpenId] = useState(null);
  const update = (fn) =>
    setProgress((p) => {
      const n = fn(p);
      save(n);
      return n;
    });

  const list = useMemo(
    () =>
      PROBLEMS.filter(
        (p) =>
          (filter.topic === "All" || p.topic === filter.topic) &&
          (filter.difficulty === "All" || p.difficulty === filter.difficulty) &&
          (filter.status === "All" || (filter.status === "Solved") === Boolean(progress.solved[p.id])) &&
          p.title.toLowerCase().includes(filter.q.toLowerCase())
      ),
    [filter, progress.solved]
  );

  if (openId) {
    const p = PROBLEMS.find((x) => x.id === openId);
    return (
      <Solver
        key={p.id}
        p={p}
        savedCode={progress.code[p.id]}
        solved={Boolean(progress.solved[p.id])}
        onBack={() => setOpenId(null)}
        onSave={(code, passed) => update((s) => ({ code: { ...s.code, [p.id]: code }, solved: passed ? { ...s.solved, [p.id]: Date.now() } : s.solved }))}
      />
    );
  }

  const solvedCount = Object.keys(progress.solved).length;
  const unsolved = PROBLEMS.filter((p) => !progress.solved[p.id]);
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4">
        <Tile label="Solved" value={`${solvedCount} / ${PROBLEMS.length}`} />
        {["Easy", "Medium", "Hard"].map((d) => (
          <Tile key={d} label={d} value={`${PROBLEMS.filter((p) => p.difficulty === d && progress.solved[p.id]).length} / ${PROBLEMS.filter((p) => p.difficulty === d).length}`} />
        ))}
      </div>
      <div className="card space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="relative min-w-48 flex-1">
            <span className="sr-only">Search problems</span>
            <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" placeholder="Search problems" value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
          </label>
          {[
            ["topic", ["All", ...PROBLEM_TOPICS]],
            ["difficulty", ["All", "Easy", "Medium", "Hard"]],
            ["status", ["All", "Solved", "Unsolved"]],
          ].map(([k, opts]) => (
            <select key={k} aria-label={k} className="input w-auto" value={filter[k]} onChange={(e) => setFilter({ ...filter, [k]: e.target.value })}>
              {opts.map((o) => (
                <option key={o} value={o}>
                  {o === "All" ? `All ${k === "status" ? "statuses" : k === "topic" ? "topics" : "levels"}` : o}
                </option>
              ))}
            </select>
          ))}
          <button className="btn-ghost" disabled={!unsolved.length} onClick={() => setOpenId(unsolved[Math.floor(Math.random() * unsolved.length)].id)}>
            <Shuffle className="size-4" /> Random unsolved
          </button>
        </div>
        <p className="text-xs text-slate-500">Solutions run in JavaScript inside your browser against hidden and sample test cases.</p>
        <div className="divide-y divide-slate-100">
          {list.map((p) => (
            <button key={p.id} onClick={() => setOpenId(p.id)} className="flex w-full items-center gap-3 px-1 py-3 text-left hover:bg-slate-50">
              {progress.solved[p.id] ? <CheckCircle2 className="size-5 shrink-0 text-emerald-500" /> : <Circle className="size-5 shrink-0 text-slate-300" />}
              <span className="flex-1">
                <span className="block font-semibold text-navy-900">{p.title}</span>
                <span className="text-xs text-slate-500">{p.topic}</span>
              </span>
              <span className={`chip ${chip(p.difficulty)}`}>{p.difficulty}</span>
            </button>
          ))}
          {!list.length && <p className="py-6 text-center text-sm text-slate-500">No problems match these filters.</p>}
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value }) {
  return (
    <div className="card py-4 text-center">
      <div className="text-[10px] font-semibold text-slate-500 uppercase">{label}</div>
      <div className="mt-1 text-2xl font-extrabold text-navy-900">{value}</div>
    </div>
  );
}

function Solver({ p, savedCode, solved, onBack, onSave }) {
  const [code, setCode] = useState(savedCode || p.starter);
  const [hints, setHints] = useState(0);
  const [run, setRun] = useState(null);
  const [busy, setBusy] = useState(false);

  const execute = async (all) => {
    setBusy(true);
    const tests = all ? p.tests : p.tests.slice(0, 2);
    const r = await runTests({ code, fn: p.fn, tests });
    const passed = all && !r.error && r.results.every((t) => t.pass);
    setRun({ ...r, all, passed });
    onSave(code, passed);
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <button className="btn-ghost" onClick={onBack}>
        <ChevronLeft className="size-4" /> All problems
      </button>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold text-navy-900">{p.title}</h2>
            <span className={`chip ${chip(p.difficulty)}`}>{p.difficulty}</span>
            {solved && <span className="chip bg-emerald-50 text-emerald-700">Solved</span>}
          </div>
          <div className="text-xs font-semibold text-slate-500">{p.topic}</div>
          <p className="text-sm text-slate-700">{p.statement}</p>
          {p.tests.slice(0, 2).map((t, i) => (
            <div key={i} className="rounded-xl bg-slate-50 p-3 font-mono text-xs">
              <div>
                <b>Input:</b> {t.args.map((a) => JSON.stringify(a)).join(", ")}
              </div>
              <div>
                <b>Output:</b> {JSON.stringify(t.expected)}
              </div>
            </div>
          ))}
          <div className="space-y-2">
            {p.hints.slice(0, hints).map((h, i) => (
              <div key={i} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                <b>Hint {i + 1}:</b> {h}
              </div>
            ))}
            {hints < p.hints.length && (
              <button className="btn-ghost text-xs" onClick={() => setHints(hints + 1)}>
                <Lightbulb className="size-4 text-amber-500" /> Reveal hint ({hints}/{p.hints.length})
              </button>
            )}
          </div>
        </div>
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl bg-navy-950 shadow">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-xs text-blue-200">
              <span>JavaScript</span>
              <button className="flex items-center gap-1 hover:text-white" onClick={() => setCode(p.starter)}>
                <RotateCcw className="size-3" /> Reset
              </button>
            </div>
            <textarea
              aria-label="Your solution"
              className="h-80 w-full resize-y bg-transparent p-4 font-mono text-sm text-blue-50 outline-none"
              spellCheck="false"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Tab") {
                  e.preventDefault();
                  const { selectionStart: s, selectionEnd: en, value } = e.target;
                  setCode(value.slice(0, s) + "  " + value.slice(en));
                  requestAnimationFrame(() => (e.target.selectionStart = e.target.selectionEnd = s + 2));
                }
              }}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <LoadingButton loading={busy} loadingText="Running..." className="btn-ghost" onClick={() => execute(false)}>
              <Play className="size-4" /> Run examples
            </LoadingButton>
            <LoadingButton loading={busy} loadingText="Running..." className="btn-accent" onClick={() => execute(true)}>
              <CheckCircle2 className="size-4" /> Submit ({p.tests.length} tests)
            </LoadingButton>
          </div>
          {run && <RunResult r={run} />}
        </div>
      </div>
    </div>
  );
}

function RunResult({ r }) {
  if (r.error)
    return (
      <div className="card border-red-200 bg-red-50 text-sm text-red-700" role="alert">
        {r.error}
        {r.logs?.length > 0 && <pre className="mt-2 text-xs text-slate-600">{r.logs.join("\n")}</pre>}
      </div>
    );
  const passed = r.results.filter((t) => t.pass).length;
  return (
    <div className="card space-y-3" role="status">
      <div className={`text-lg font-bold ${passed === r.results.length ? "text-emerald-600" : "text-amber-600"}`}>
        {r.passed ? "Accepted. All tests passed!" : `${passed} / ${r.results.length} tests passed`}
      </div>
      {r.results.map((t, i) => (
        <div key={i} className="flex items-start gap-2 font-mono text-xs">
          {t.pass ? <CheckCircle2 className="size-4 shrink-0 text-emerald-500" /> : <XCircle className="size-4 shrink-0 text-red-500" />}
          <div>
            <div>Input: {t.input}</div>
            {!t.pass && (
              <div className="text-slate-600">
                Expected {t.expected}, got <span className="text-red-600">{t.output}</span>
              </div>
            )}
          </div>
        </div>
      ))}
      {r.logs?.length > 0 && <pre className="rounded-lg bg-slate-50 p-2 text-xs text-slate-600">{r.logs.join("\n")}</pre>}
    </div>
  );
}
