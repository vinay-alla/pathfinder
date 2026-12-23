import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, ChevronLeft, Circle, Lightbulb, Play, RotateCcw, Search, Shuffle, XCircle } from "lucide-react";
import { PROBLEMS, PROBLEM_TOPICS, testsFor } from "../../../lib/problemBank.js";
import { preloadPython, runTests, TIME_LIMIT_MS } from "../../../lib/runCode.js";
import { DIFF_CHIP } from "../../../lib/constants.js";
import { ErrorNote, Loading, LoadingButton } from "../../../components/ui.jsx";
import { useReveal } from "../../../lib/useReveal.js";
import { api } from "../../../lib/api.js";
import { useLive } from "../../../lib/realtime.js";

// Progress is kept on the server. Older versions kept it in this browser only; that is moved over once.
const OLD_KEY = "pf_problem_bank";
const COUNTS = "Saved. Our server ran your solution too, so it counts towards your coding score.";
const EMPTY = { solved: {}, verified: {}, code: {} };
const LANG = { javascript: "", python: ":py" };
const codeKey = (id, language) => id + LANG[language];

function fromServer(progress) {
  const s = { solved: {}, verified: {}, code: {} };
  for (const [id, p] of Object.entries(progress)) {
    if (p.solvedAt) s.solved[id] = Date.parse(p.solvedAt);
    if (p.verified) s.verified[id] = true;
    for (const language of Object.keys(LANG)) if (p.code?.[language]) s.code[codeKey(id, language)] = p.code[language];
  }
  return s;
}

function readOld() {
  try {
    return JSON.parse(localStorage.getItem(OLD_KEY));
  } catch {
    return null;
  }
}

async function moveOldProgress(old, server) {
  const known = new Set(PROBLEMS.map((p) => p.id));
  for (const [key, code] of Object.entries(old.code || {})) {
    const [id, py] = key.split(":");
    const language = py ? "python" : "javascript";
    if (!known.has(id) || server.code[key] || typeof code !== "string") continue;
    // A solve is only recorded if the server's own check passes too
    if (old.solved?.[id]) await api(`/bank/${id}/solve`, { method: "POST", body: { language, code } }).catch(() => api(`/bank/${id}`, { method: "PUT", body: { language, code } }));
    else await api(`/bank/${id}`, { method: "PUT", body: { language, code } });
  }
  localStorage.removeItem(OLD_KEY);
}
const chip = (d) =>
  DIFF_CHIP?.[d] ||
  {
    Easy: "bg-emerald-50 text-emerald-700",
    Medium: "bg-amber-50 text-amber-700",
    Hard: "bg-red-50 text-red-700",
  }[d];

export default function ProblemBank() {
  const [progress, setProgress] = useState(EMPTY);
  const [state, setState] = useState("loading");
  const [filter, setFilter] = useState({
    q: "",
    topic: "All",
    difficulty: "All",
    status: "All",
  });
  const [openId, setOpenId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [checking, setChecking] = useState(null); // the problem whose Python solution the server is running

  const reload = () =>
    api("/bank")
      .then(async ({ progress: p }) => {
        let s = fromServer(p);
        const old = readOld();
        if (old?.code && Object.keys(old.code).length) {
          await moveOldProgress(old, s).catch(() => {});
          s = fromServer((await api("/bank")).progress);
        }
        setProgress(s);
        setState("ready");
      })
      .catch((e) => setState(e.message));
  useEffect(() => {
    reload();
  }, []);

  // Python solutions are checked after the reply. The server says when it's done; if the live
  // connection is down, look every few seconds instead.
  const readCheck = async () => {
    if (!checking) return;
    const { progress: p } = await api("/bank");
    const check = p[checking]?.check;
    if (check?.status === "checking") return;
    setProgress(fromServer(p));
    setChecking(null);
    setNotice(check?.status === "failed" ? { ok: false, text: check.error } : { ok: true, text: COUNTS });
  };
  useLive("bank", () => readCheck().catch(() => {}));
  useEffect(() => {
    if (!checking) return;
    const t = setInterval(() => readCheck().catch(() => {}), 5000);
    return () => clearInterval(t);
  });

  // Drafts are saved quietly; a solve is checked again by the server before it counts
  const onSave = async (id, language, code, passed) => {
    setProgress((s) => ({ ...s, code: { ...s.code, [codeKey(id, language)]: code } }));
    if (!passed) return api(`/bank/${id}`, { method: "PUT", body: { language, code } }).catch(() => {});
    setNotice(null);
    setProgress((s) => ({ ...s, solved: { ...s.solved, [id]: Date.now() } }));
    try {
      const r = await api(`/bank/${id}/solve`, { method: "POST", body: { language, code } });
      if (r.verified) setProgress((s) => ({ ...s, verified: { ...s.verified, [id]: true } }));
      if (r.checking) setChecking(id);
      setNotice({
        ok: true,
        text: r.checking ? "Saved. Our server is running your solution too; this can take up to a minute." : r.verified ? COUNTS : "Saved as solved. This server doesn't check Python, so it doesn't change your coding score; solve it in JavaScript for that.",
      });
    } catch (e) {
      setProgress((s) => {
        const solved = { ...s.solved };
        delete solved[id];
        return { ...s, solved };
      });
      setNotice({ ok: false, text: e.message });
    }
  };

  const list = useMemo(
    () =>
      PROBLEMS.filter(
        (p) =>
          (filter.topic === "All" || p.topic === filter.topic) &&
          (filter.difficulty === "All" || p.difficulty === filter.difficulty) &&
          (filter.status === "All" || (filter.status === "Solved") === Boolean(progress.solved[p.id])) &&
          p.title.toLowerCase().includes(filter.q.toLowerCase()),
      ),
    [filter, progress.solved],
  );

  if (openId) {
    const p = PROBLEMS.find((x) => x.id === openId);
    return (
      <Solver
        key={p.id}
        p={p}
        savedCode={progress.code}
        solved={Boolean(progress.solved[p.id])}
        verified={Boolean(progress.verified[p.id])}
        notice={notice}
        onBack={() => {
          setNotice(null);
          setOpenId(null);
        }}
        onSave={(language, code, passed) => onSave(p.id, language, code, passed)}
      />
    );
  }

  if (state === "loading") return <Loading />;
  if (state !== "ready")
    return (
      <ErrorNote
        error={`Couldn't load your progress. ${state}`}
        onRetry={() => {
          setState("loading");
          reload();
        }}
      />
    );

  const solvedCount = Object.keys(progress.solved).length;
  const unsolved = PROBLEMS.filter((p) => !progress.solved[p.id]);
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-4">
        <Tile label="Solved" value={`${solvedCount} / ${PROBLEMS.length}`} />
        {["Easy", "Medium", "Hard"].map((d) => (
          <Tile
            key={d}
            label={d}
            value={`${PROBLEMS.filter((p) => p.difficulty === d && progress.solved[p.id]).length} / ${PROBLEMS.filter((p) => p.difficulty === d).length}`}
          />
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
        <p className="text-xs text-slate-500">
          Solve in JavaScript or Python. Code runs in a sandbox in your browser; Submit adds hidden edge cases and, for some problems, a large stress input with
          a time limit.
        </p>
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
      <div className="text-[10px] font-semibold text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-extrabold text-navy-900">{value}</div>
    </div>
  );
}

function Solver({ p, savedCode, solved, verified, notice, onBack, onSave }) {
  const [lang, setLang] = useState(() => (savedCode[`${p.id}:py`] && !savedCode[p.id] ? "python" : "javascript"));
  const keyFor = (l) => (l === "python" ? `${p.id}:py` : p.id);
  const starterFor = (l) => (l === "python" ? p.pyStarter : p.starter);
  const [code, setCode] = useState(() => savedCode[keyFor(lang)] || starterFor(lang));
  const [hints, setHints] = useState(0);
  const [run, setRun] = useState(null);
  const result = useReveal(run);
  const [busy, setBusy] = useState(false);

  const execute = async (all) => {
    setBusy(true);
    const r = await runTests({
      code,
      fn: lang === "python" ? p.pyFn : p.fn,
      tests: testsFor(p, all),
      language: lang,
    });
    const passed = all && !r.error && r.results.every((t) => t.pass);
    setRun({ ...r, all, passed });
    setBusy(false);
    onSave(lang, code, passed);
  };

  const switchLang = (l) => {
    if (l === lang) return;
    onSave(lang, code, false);
    if (l === "python") preloadPython();
    setLang(l);
    setCode(savedCode[keyFor(l)] || starterFor(l));
    setRun(null);
  };
  const submitCount = p.tests.length + p.hidden.length + (p.stress ? 1 : 0);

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
            {solved && <span className="chip bg-emerald-50 text-emerald-700">{verified ? "Solved · checked" : "Solved"}</span>}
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
          <div className="theme-fixed code-surface overflow-hidden rounded-2xl bg-navy-950">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-xs text-ink-200">
              <div role="radiogroup" aria-label="Language" className="flex gap-1">
                {[
                  ["javascript", "JavaScript"],
                  ["python", "Python"],
                ].map(([l, label]) => (
                  <button
                    key={l}
                    role="radio"
                    aria-checked={lang === l}
                    onClick={() => switchLang(l)}
                    className={`rounded-md px-2 py-0.5 ${lang === l ? "bg-white/15 font-semibold text-white" : "hover:text-white"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="hidden text-ink-300/70 sm:inline">Time limit {TIME_LIMIT_MS[lang] / 1000}s</span>
              <button className="flex items-center gap-1 hover:text-white" onClick={() => setCode(starterFor(lang))}>
                <RotateCcw className="size-3" /> Reset
              </button>
            </div>
            <textarea
              aria-label="Your solution"
              className="h-80 w-full resize-y bg-transparent p-4 font-mono text-sm text-ink-50 outline-none"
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
            <LoadingButton
              loading={busy}
              loadingText={lang === "python" ? "Starting Python..." : "Running..."}
              className="btn-ghost"
              onClick={() => execute(false)}
            >
              <Play className="size-4" /> Run examples
            </LoadingButton>
            <LoadingButton loading={busy} loadingText="Running..." className="btn-accent" onClick={() => execute(true)}>
              <CheckCircle2 className="size-4" /> Submit ({submitCount} tests)
            </LoadingButton>
          </div>
          <div ref={result} className="scroll-mt-20 empty:hidden">{run && <RunResult r={run} />}</div>
          {notice && (
            <div aria-live="polite" className={`rounded-xl border px-4 py-2.5 text-sm ${notice.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"}`}>
              {notice.text}
            </div>
          )}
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
      <div className={`text-lg font-bold ${passed === r.results.length ? "text-emerald-700" : "text-amber-700"}`}>
        {r.passed ? "Accepted. All tests passed!" : `${passed} / ${r.results.length} tests passed`}
      </div>
      {r.results.map((t, i) => (
        <div key={i} className="flex items-start gap-2 font-mono text-xs">
          {t.pass ? <CheckCircle2 className="size-4 shrink-0 text-emerald-500" /> : <XCircle className="size-4 shrink-0 text-red-500" />}
          {t.hidden ? (
            <div>
              <div>
                {/^Stress/.test(t.input) ? t.input : "Hidden test"}
                {typeof t.ms === "number" && <span className="text-slate-500"> · {t.ms} ms</span>}
              </div>
              {/* Hidden inputs stay hidden; only say what kind of failure it was */}
              {!t.pass && <div className="text-red-700">{/^(Memory|\w*Error)/.test(t.output) ? t.output : "Wrong answer"}</div>}
            </div>
          ) : (
            <div>
              <div>Input: {t.input}</div>
              {!t.pass && (
                <div className="text-slate-600">
                  Expected {t.expected}, got <span className="text-red-700">{t.output}</span>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
      {r.logs?.length > 0 && <pre className="rounded-lg bg-slate-50 p-2 text-xs text-slate-600">{r.logs.join("\n")}</pre>}
    </div>
  );
}
