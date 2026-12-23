import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useCountdown } from "../../lib/useCountdown.js";
import { BookOpenCheck, ChevronLeft, Clock, Code2, Database, Lightbulb, ListChecks, Play, Sparkles } from "lucide-react";
import { post } from "../../lib/api.js";
import { useStream } from "../../lib/stream.js";
import StreamStatus, { Cursor } from "../../components/StreamStatus.jsx";
import { DIFFICULTIES, LANGUAGES, TOPICS } from "../../lib/constants.js";
import { ErrorNote, LoadingButton, MockNote, PageHeader, Select } from "../../components/ui.jsx";
import ProblemBank from "./practice/ProblemBank.jsx";
import TopicQuiz from "./practice/TopicQuiz.jsx";

const TABS = [
  ["bank", "Problem Bank", Database],
  ["coding", "AI Coding", Code2],
  ["quiz", "Topic Quiz", BookOpenCheck],
  ["mcq", "AI MCQ Test", ListChecks],
];

export default function Practice() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState(() => (TABS.some(([id]) => id === params.get("tab")) ? params.get("tab") : "bank"));
  return (
    <div className="space-y-6">
      <PageHeader
        tag="Practice Lab 2.0"
        title="AI Practice & Assessment Lab"
        subtitle="Solve real problems with test cases, take topic quizzes, or generate AI challenges"
        right={
          <div className="glass flex flex-wrap gap-1 rounded-full p-1" role="tablist">
            {TABS.map(([id, label, Icon]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={`pill-tab ${tab === id ? "pill-tab-active" : ""}`} onClick={() => setTab(id)}>
                <Icon className="size-4" /> {label}
              </button>
            ))}
          </div>
        }
      />
      {tab === "bank" && <ProblemBank />}
      {tab === "coding" && <Coding />}
      {tab === "quiz" && <TopicQuiz />}
      {tab === "mcq" && <Mcq />}
    </div>
  );
}

function Controls({ opts, setOpts, countOptions, onGenerate, loading, label }) {
  const set = (k) => (v) => setOpts({ ...opts, [k]: v });
  return (
    <div className="card space-y-4">
      <h2 className="font-bold text-ink-900">Playground controls</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Select label="Topic" value={opts.topic} onChange={set("topic")} options={TOPICS} />
        <label className="block">
          <span className="label">Custom topic (optional)</span>
          <input className="input" placeholder="e.g. Graph Dijkstra" value={opts.custom} onChange={(e) => set("custom")(e.target.value)} />
        </label>
        <Select label="Language" value={opts.language} onChange={set("language")} options={LANGUAGES} />
        <Select label="Difficulty" value={opts.difficulty} onChange={set("difficulty")} options={DIFFICULTIES} />
      </div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="w-48">
          <Select label="Number of questions" value={opts.count} onChange={set("count")} options={countOptions.map((n) => [n, `${n} Questions`])} />
        </div>
        <LoadingButton loading={loading} loadingText="Generating..." className="btn-accent" onClick={onGenerate}>
          <Sparkles className="size-4" /> {label}
        </LoadingButton>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Coding
function Coding() {
  const [opts, setOpts] = useState({ topic: "Arrays", custom: "", language: "JavaScript", difficulty: "Intermediate", count: 3 });
  const [set, setSet] = useState(null); // { problems, mock }
  const [states, setStates] = useState([]); // per problem: { code, hints, result }
  const [active, setActive] = useState(null);
  const [loading, setLoading] = useState(false);
  const review = useStream();
  const [error, setError] = useState("");

  const generate = async () => {
    setLoading(true);
    setError("");
    try {
      const r = await post("/ai/practice/coding", { ...opts, topic: opts.custom || opts.topic });
      setSet({ problems: r.problems || [], mock: r._mock, language: opts.language, topic: opts.custom || opts.topic });
      setStates((r.problems || []).map((p) => ({ code: p.starterCode || "", hints: 0, result: null })));
      setActive(null);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const update = (i, patch) => setStates((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const evaluate = async () => {
    setError("");
    update(active, { result: null });
    try {
      const result = await review.run("/ai/practice/evaluate", { problem: set.problems[active], code: states[active].code, language: set.language });
      if (result) update(active, { result });
      else setError("Review stopped. Nothing was scored; submit again whenever you're ready.");
    } catch (e) {
      setError(e.message);
    }
  };

  if (set && active !== null) {
    const p = set.problems[active];
    const st = states[active];
    return (
      <div className="space-y-4">
        <button className="btn-ghost" onClick={() => (review.stop(), setActive(null))}>
          <ChevronLeft className="size-4" /> Back to scorecard
        </button>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card space-y-4">
            <h2 className="text-xl font-bold text-ink-900">{p.title}</h2>
            <p className="text-sm whitespace-pre-wrap text-slate-600">{p.statement}</p>
            {p.examples?.map((ex, i) => (
              <div key={i} className="rounded-xl bg-white/50 p-3 font-mono text-xs">
                <div><b>Input:</b> {ex.input}</div>
                <div><b>Output:</b> {ex.output}</div>
              </div>
            ))}
            {p.constraints?.length > 0 && (
              <ul className="list-disc pl-5 text-xs text-slate-500">
                {p.constraints.map((c) => <li key={c}>{c}</li>)}
              </ul>
            )}
            <div className="space-y-2">
              {p.hints?.slice(0, st.hints).map((h, i) => (
                <div key={i} className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                  <b>Hint {i + 1}:</b> {h}
                </div>
              ))}
              {st.hints < (p.hints?.length || 0) && (
                <button className="btn-ghost text-xs" onClick={() => update(active, { hints: st.hints + 1 })}>
                  <Lightbulb className="size-4 text-amber-500" /> Reveal hint ({st.hints}/{p.hints.length})
                </button>
              )}
            </div>
          </div>
          <div className="space-y-4">
            <div className="theme-fixed code-surface overflow-hidden rounded-2xl bg-ink-950">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-2 text-xs text-ink-200">
                <span>{set.language}</span>
                <span>solution</span>
              </div>
              <textarea
                className="h-80 w-full resize-y bg-transparent p-4 font-mono text-sm text-ink-50 outline-none"
                spellCheck="false"
                value={st.code}
                onChange={(e) => update(active, { code: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Tab") {
                    e.preventDefault();
                    const { selectionStart: s, selectionEnd: en, value } = e.target;
                    update(active, { code: value.slice(0, s) + "  " + value.slice(en) });
                    requestAnimationFrame(() => (e.target.selectionStart = e.target.selectionEnd = s + 2));
                  }
                }}
              />
            </div>
            <LoadingButton loading={review.busy} loadingText="AI is reviewing..." className="btn-accent w-full" onClick={evaluate} disabled={!st.code.trim()}>
              <Play className="size-4" /> Submit for AI evaluation
            </LoadingButton>
            <ErrorNote error={error} />
            {review.busy && (
              <div className="card space-y-3">
                <StreamStatus label="Reviewing your code. The score comes at the end." onStop={review.stop} />
                {review.partial?.feedback && (
                  <p className="text-sm text-slate-600">
                    {review.partial.feedback}
                    {!review.partial.improvements && <Cursor />}
                  </p>
                )}
                {review.partial?.improvements?.length > 0 && (
                  <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
                    {review.partial.improvements.map((x, i, all) => (
                      <li key={i}>
                        {x}
                        {i === all.length - 1 && <Cursor />}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {st.result && <Verdict r={st.result} />}
          </div>
        </div>
      </div>
    );
  }

  const results = states.map((s) => s.result).filter(Boolean);
  const solved = results.filter((r) => r.status === "correct").length;
  const accuracy = results.length ? Math.round(results.reduce((a, r) => a + r.score, 0) / set.problems.length) : 0;

  return (
    <div className="space-y-6">
      <Controls opts={opts} setOpts={setOpts} countOptions={[1, 2, 3, 5]} onGenerate={generate} loading={loading} label="Generate challenge set" />
      <ErrorNote error={error} />
      {set && (
        <div className="card space-y-5">
          <MockNote show={set.mock} />
          <h2 className="text-xl font-bold text-ink-900">Coding Session Scorecard</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <ScoreTile label="Overall accuracy" value={`${accuracy}%`} />
            <ScoreTile label="Problems solved" value={`${solved} / ${set.problems.length}`} tone="text-emerald-700" />
            <ScoreTile label="Attempted / partial" value={results.length - solved} tone="text-amber-700" />
            <ScoreTile label="Total hints used" value={states.reduce((a, s) => a + s.hints, 0)} />
          </div>
          <div className="space-y-2">
            {set.problems.map((p, i) => {
              const r = states[i]?.result;
              return (
                <button key={i} onClick={() => setActive(i)} className="flex w-full items-center gap-4 rounded-xl border border-ink-950/10 p-4 text-left hover:border-aqua-500">
                  <span className="grid size-7 place-items-center rounded-full bg-slate-100 text-xs font-bold">{i + 1}</span>
                  <div className="flex-1">
                    <div className="font-semibold text-ink-900">{p.title}</div>
                    <div className="text-xs text-slate-500">
                      Topic: {set.topic} · Hints: {states[i]?.hints}/{p.hints?.length || 0}
                    </div>
                  </div>
                  <StatusChip status={r?.status} />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

function Verdict({ r }) {
  return (
    <div className="card space-y-3">
      <MockNote show={r._mock} />
      <div className="flex items-center justify-between">
        <StatusChip status={r.status} />
        <span className="text-2xl font-extrabold text-ink-900">{r.score}/100</span>
      </div>
      <div className="flex gap-2 text-xs">
        <span className="chip bg-slate-100">Time: {r.timeComplexity}</span>
        <span className="chip bg-slate-100">Space: {r.spaceComplexity}</span>
      </div>
      <p className="text-sm text-slate-600">{r.feedback}</p>
      {r.improvements?.length > 0 && (
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
          {r.improvements.map((x) => <li key={x}>{x}</li>)}
        </ul>
      )}
    </div>
  );
}

function StatusChip({ status }) {
  const map = {
    correct: "bg-emerald-50 text-emerald-700",
    partial: "bg-amber-50 text-amber-700",
    incorrect: "bg-red-50 text-red-700",
  };
  return <span className={`chip capitalize ${map[status] || "bg-slate-100 text-slate-500"}`}>{status || "Unattempted"}</span>;
}

function ScoreTile({ label, value, tone = "text-ink-900" }) {
  return (
    <div className="rounded-xl bg-white/50 p-4 text-center">
      <div className="text-[10px] font-semibold text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-extrabold ${tone}`}>{value}</div>
    </div>
  );
}

// ---------------------------------------------------------------- MCQ
function Mcq() {
  const [opts, setOpts] = useState({ topic: "Arrays", custom: "", language: "JavaScript", difficulty: "Intermediate", count: 10 });
  const [test, setTest] = useState(null); // { questions, mock, topic }
  const [answers, setAnswers] = useState([]);
  const [idx, setIdx] = useState(0);
  const [done, setDone] = useState(false);
  const [result, setResult] = useState(null); // graded by the server
  const [deadline, setDeadline] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const generate = async () => {
    setLoading(true);
    setError("");
    try {
      const topic = opts.custom || `${opts.topic} in ${opts.language}`;
      const r = await post("/ai/practice/mcq", { ...opts, topic });
      const qs = r.questions || [];
      setResult(null);
      setTest({ id: r.id, questions: qs, mock: r._mock, topic });
      setAnswers(Array(qs.length).fill(null));
      setIdx(0);
      setDone(false);
      setDeadline(Date.now() + qs.length * 60 * 1000);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const finish = async () => {
    setDeadline(null);
    setLoading(true);
    setError("");
    try {
      setResult(await post("/ai/practice/mcq/submit", { id: test.id, answers }));
      setDone(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // Auto-submit when the test time runs out
  const timeLeft = useCountdown(deadline, (test?.questions.length || 0) * 60, finish);

  if (!test)
    return (
      <>
        <Controls opts={opts} setOpts={setOpts} countOptions={[5, 10, 15]} onGenerate={generate} loading={loading} label="Start assessment" />
        <div className="mt-4"><ErrorNote error={error} /></div>
      </>
    );

  const q = test.questions[idx];
  if (done)
    return (
      <div className="card space-y-5">
        <div className="text-center">
          <div className="label">Assessment complete</div>
          <div className="text-5xl font-extrabold text-ink-900">{result.score}%</div>
          <div className="text-sm text-slate-500">
            {result.correct} of {result.total} correct
            {!result.counted && " · sample questions, not counted towards your score"}
          </div>
        </div>
        {test.questions.map((qq, i) => (
          <div key={i} className={`rounded-xl border p-4 ${result.results[i].correct ? "border-emerald-200 bg-emerald-50/50" : "border-red-200 bg-red-50/50"}`}>
            <div className="font-medium text-ink-900">
              {i + 1}. {qq.question}
            </div>
            <div className="mt-1 text-sm">
              Your answer: <b>{answers[i] !== null ? qq.options[answers[i]] : "—"}</b> · Correct: <b>{qq.options[result.results[i].answerIndex]}</b>
            </div>
            <div className="mt-1 text-xs text-slate-500">{result.results[i].explanation}</div>
          </div>
        ))}
        <button className="btn-primary" onClick={() => setTest(null)}>Take another test</button>
      </div>
    );

  return (
    <div className="card space-y-5">
      <MockNote show={test.mock} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="chip bg-ink-50 text-ink-700">
          Question {idx + 1} of {test.questions.length}
        </span>
        <div className="flex flex-wrap gap-1">
          {test.questions.map((_, i) => (
            <button
              key={i}
              onClick={() => setIdx(i)}
              className={`size-7 rounded-full text-xs font-semibold ${
                i === idx ? "bg-ink-900 text-white" : answers[i] !== null ? "bg-ink-100 text-ink-700" : "bg-slate-100 text-slate-500"
              }`}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <span className={`chip gap-1 ${timeLeft < 60 ? "bg-red-50 text-red-700" : "bg-slate-100"}`}>
          <Clock className="size-3" /> {Math.floor(timeLeft / 60)}:{String(timeLeft % 60).padStart(2, "0")}
        </span>
      </div>
      <h3 className="text-lg font-semibold text-ink-900">{q.question}</h3>
      {q.code && <pre role="region" aria-label="Code" tabIndex={0} className="theme-fixed overflow-x-auto rounded-xl bg-ink-950 p-4 font-mono text-sm text-ink-50">{q.code}</pre>}
      <div className="grid gap-3 sm:grid-cols-2">
        {q.options.map((o, i) => (
          <button
            key={i}
            onClick={() => setAnswers((a) => a.map((x, j) => (j === idx ? i : x)))}
            className={`rounded-xl border px-4 py-3 text-left text-sm ${answers[idx] === i ? "border-aqua-500 bg-ink-50 ring-2 ring-aqua-400/30" : "border-ink-950/10 hover:bg-ink-50/60"}`}
          >
            {o}
          </button>
        ))}
      </div>
      <div className="flex justify-between">
        <button className="btn-ghost" disabled={idx === 0} onClick={() => setIdx(idx - 1)}>
          Previous
        </button>
        <div className="flex gap-2">
          <button
            className="btn-ghost text-red-700"
            onClick={() => {
              setDeadline(null);
              setTest(null);
            }}
          >
            Cancel test
          </button>
          {idx < test.questions.length - 1 ? (
            <button className="btn-primary" onClick={() => setIdx(idx + 1)}>
              Next question
            </button>
          ) : (
            <LoadingButton loading={loading} loadingText="Checking..." className="btn-accent" onClick={finish}>
              Submit test
            </LoadingButton>
          )}
        </div>
      </div>
      <ErrorNote error={error} />
    </div>
  );
}
