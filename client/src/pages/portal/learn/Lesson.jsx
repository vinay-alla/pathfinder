import { Fragment, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Circle, Clock, Code2, ExternalLink, Hammer, Lightbulb, RefreshCw } from "lucide-react";
import { api, post } from "../../../lib/api.js";
import { ErrorNote, LoadingButton, MockNote } from "../../../components/ui.jsx";
import Spinner from "../../../components/Spinner.jsx";

// Plain text with `inline code`; paragraphs separated by blank lines
function RichText({ text }) {
  return text.split(/\n{2,}/).map((para, i) => (
    <p key={i} className="mb-3 last:mb-0">
      {para.split(/(`[^`]+`)/).map((part, j) =>
        part.startsWith("`") && part.endsWith("`") ? (
          <code key={j} className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[0.9em] text-aubergine-900">
            {part.slice(1, -1)}
          </code>
        ) : (
          <Fragment key={j}>{part}</Fragment>
        )
      )}
    </p>
  ));
}

// Remount per lesson so each one starts from a clean state (no stale quiz answers)
export default function LessonPage() {
  const { stage, topic } = useParams();
  return <Lesson key={`${stage}/${topic}`} stage={stage} topic={topic} />;
}

function Lesson({ stage, topic }) {
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState([]);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState("");

  const fetchLesson = (refresh) =>
    api(`/learn/${stage}/${topic}${refresh ? "?refresh=1" : ""}`).then((r) => {
      setD(r);
      setAnswers(Array(r.lesson.quiz.length).fill(null));
    });

  useEffect(() => {
    let alive = true;
    window.scrollTo(0, 0);
    api(`/learn/${stage}/${topic}`)
      .then((r) => {
        if (!alive) return;
        setD(r);
        setAnswers(Array(r.lesson.quiz.length).fill(null));
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [stage, topic]);

  // "Regenerate with AI": user-triggered, so resetting state here is fine
  const regenerate = () => {
    setD(null);
    setError("");
    setResult(null);
    fetchLesson(true).catch((e) => setError(e.message));
  };

  if (!d)
    return error ? (
      <div className="space-y-4">
        <ErrorNote error={error} />
        <Link to="/app/learn" className="btn-ghost w-fit">
          <ArrowLeft className="size-4" /> Back to modules
        </Link>
      </div>
    ) : (
      <div className="grid h-64 place-items-center gap-2 text-center text-sm text-slate-500">
        <div>
          <Spinner />
          <p className="mt-2">Preparing your lesson...</p>
        </div>
      </div>
    );

  const { lesson: l, module: m } = d;
  const setDone = (done) => {
    setD((x) => ({
      ...x,
      lesson: { ...x.lesson, done },
      module: { ...x.module, lessons: x.module.lessons.map((y) => (y.index === l.index ? { ...y, done } : y)) },
    }));
  };

  const submitQuiz = async () => {
    setBusy("quiz");
    try {
      const r = await post(`/learn/${stage}/${topic}/quiz`, { answers });
      setResult(r);
      if (r.done) setDone(true);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  const toggleDone = async () => {
    setBusy("done");
    try {
      const r = await post(`/learn/${stage}/${topic}/complete`, { done: !l.done });
      setDone(r.done);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_17rem]">
      <div className="min-w-0 space-y-6">
        <div className="flex flex-wrap items-center gap-2 text-sm text-slate-500">
          <Link to="/app/learn" className="hover:text-aubergine-600">
            Learn
          </Link>
          <span>/</span>
          <span>
            Module {m.index + 1}: {m.title}
          </span>
        </div>

        <div className="card space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="chip bg-aubergine-50 text-aubergine-700">Lesson {l.index + 1}</span>
            <span className="chip gap-1 bg-slate-100 text-slate-600">
              <Clock className="size-3" /> ~{l.minutes} min
            </span>
            {l.done && (
              <span className="chip gap-1 bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="size-3" /> Completed
              </span>
            )}
          </div>
          <h1 className="text-2xl font-extrabold text-aubergine-900">{l.title}</h1>
          <div className="text-slate-600">
            <RichText text={l.overview} />
          </div>
          {l.mock && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <MockNote show />
              <button className="btn-ghost text-xs" onClick={regenerate}>
                <RefreshCw className="size-3.5" /> Regenerate with AI
              </button>
            </div>
          )}
        </div>

        {l.sections.map((s) => (
          <div key={s.heading} className="card">
            <h2 className="mb-3 text-lg font-bold text-aubergine-900">{s.heading}</h2>
            <div className="text-sm leading-relaxed text-slate-700">
              <RichText text={s.body} />
            </div>
          </div>
        ))}

        {l.codeExample && (
          <div className="overflow-hidden rounded-2xl bg-aubergine-950 shadow">
            <div className="flex items-center gap-2 border-b border-white/10 px-4 py-2 text-xs text-aubergine-200">
              <Code2 className="size-4" /> Example {l.codeExample.language && `· ${l.codeExample.language}`}
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-sm text-aubergine-50">{l.codeExample.code}</pre>
            {l.codeExample.explanation && <p className="border-t border-white/10 px-4 py-3 text-sm text-aubergine-100">{l.codeExample.explanation}</p>}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          {l.keyPoints.length > 0 && (
            <div className="card">
              <h3 className="mb-2 flex items-center gap-2 font-bold text-aubergine-900">
                <Lightbulb className="size-4 text-amber-500" /> Key takeaways
              </h3>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                {l.keyPoints.map((k) => <li key={k}>{k}</li>)}
              </ul>
            </div>
          )}
          {l.commonMistakes.length > 0 && (
            <div className="card">
              <h3 className="mb-2 flex items-center gap-2 font-bold text-aubergine-900">
                <AlertTriangle className="size-4 text-red-500" /> Common mistakes
              </h3>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                {l.commonMistakes.map((k) => <li key={k}>{k}</li>)}
              </ul>
            </div>
          )}
        </div>

        {l.practice && (
          <div className="card border-aubergine-200 bg-aubergine-50/50">
            <h3 className="mb-1 flex items-center gap-2 font-bold text-aubergine-900">
              <Hammer className="size-4 text-aubergine-600" /> Practice task
            </h3>
            <p className="text-sm text-slate-700">{l.practice}</p>
          </div>
        )}

        {l.resources.length > 0 && (
          <div className="card">
            <h3 className="mb-2 font-bold text-aubergine-900">Learning resources</h3>
            <div className="space-y-1.5">
              {l.resources.map((r, i) => (
                <a key={i} href={r.url} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-lg bg-white/50 px-3 py-2 text-sm hover:bg-aubergine-50">
                  <span>
                    <span className="chip mr-2 bg-white text-slate-500">{r.type}</span>
                    {r.title}
                  </span>
                  <ExternalLink className="size-3.5 text-aubergine-600" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Quiz or self-check */}
        <div className="card space-y-4">
          {l.quiz.length > 0 ? (
            <>
              <div>
                <h3 className="font-bold text-aubergine-900">Check your understanding</h3>
                <p className="text-xs text-slate-500">Score 60% or more to complete this lesson.{l.quizScore !== null && ` Your best: ${l.quizScore}%.`}</p>
              </div>
              {l.quiz.map((q, i) => (
                <div key={i}>
                  <div className="mb-2 text-sm font-semibold text-aubergine-900">
                    {i + 1}. {q.question}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {q.options.map((o, j) => {
                      const r = result?.results[i];
                      const tone = r
                        ? j === r.answerIndex
                          ? "border-emerald-400 bg-emerald-50"
                          : answers[i] === j
                            ? "border-red-300 bg-red-50"
                            : "border-aubergine-950/10"
                        : answers[i] === j
                          ? "border-marigold-500 bg-aubergine-50 ring-2 ring-marigold-400/30"
                          : "border-aubergine-950/10 hover:bg-aubergine-50/60";
                      return (
                        <button key={j} disabled={!!result} onClick={() => setAnswers((a) => a.map((x, k) => (k === i ? j : x)))} className={`rounded-xl border px-3 py-2.5 text-left text-sm ${tone}`}>
                          {o}
                        </button>
                      );
                    })}
                  </div>
                  {result?.results[i]?.explanation && <p className="mt-1.5 text-xs text-slate-500">{result.results[i].explanation}</p>}
                </div>
              ))}
              {result ? (
                <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl p-4 ${result.passed ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
                  <span className="font-semibold">
                    {result.correct}/{result.total} correct ({result.score}%). {result.passed ? "Lesson completed!" : "Review the lesson and try again."}
                  </span>
                  {!result.passed && (
                    <button
                      className="btn-ghost text-xs"
                      onClick={() => {
                        setResult(null);
                        setAnswers(Array(l.quiz.length).fill(null));
                      }}
                    >
                      Retry quiz
                    </button>
                  )}
                </div>
              ) : (
                <LoadingButton loading={busy === "quiz"} loadingText="Checking..." className="btn-accent" disabled={answers.some((a) => a === null)} onClick={submitQuiz}>
                  Submit answers
                </LoadingButton>
              )}
            </>
          ) : (
            <div>
              <h3 className="font-bold text-aubergine-900">Self-check</h3>
              <p className="text-sm text-slate-500">This lesson has no quiz. Mark it complete once you can explain the topic and have done the practice task.</p>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <span className="text-xs text-slate-500">Completion also updates this topic on your roadmap.</span>
            <LoadingButton loading={busy === "done"} loadingText="Saving..." className={l.done ? "btn-ghost text-xs" : "btn-primary text-xs"} onClick={toggleDone}>
              {l.done ? "Mark as not done" : l.quiz.length ? "I already know this. Mark complete" : "Mark lesson complete"}
            </LoadingButton>
          </div>
        </div>

        <div className="flex justify-between gap-3">
          {d.prev ? (
            <Link to={`/app/learn/${d.prev.module}/${d.prev.lesson}`} className="btn-ghost max-w-[48%]">
              <ArrowLeft className="size-4 shrink-0" /> <span className="truncate">{d.prev.title}</span>
            </Link>
          ) : (
            <span />
          )}
          {d.next && (
            <Link to={`/app/learn/${d.next.module}/${d.next.lesson}`} className="btn-primary max-w-[48%]">
              <span className="truncate">{d.next.title}</span> <ArrowRight className="size-4 shrink-0" />
            </Link>
          )}
        </div>
      </div>

      {/* Module outline */}
      <aside className="card h-fit lg:sticky lg:top-24">
        <div className="label">Module {m.index + 1}</div>
        <div className="mb-3 font-bold text-aubergine-900">{m.title}</div>
        <div className="space-y-1">
          {m.lessons.map((x) => (
            <Link
              key={x.index}
              to={`/app/learn/${m.index}/${x.index}`}
              className={`flex items-center gap-2 rounded-lg px-2 py-2 text-sm ${x.index === l.index ? "bg-aubergine-50 font-semibold text-aubergine-700" : "text-slate-600 hover:bg-aubergine-50/60"}`}
            >
              {x.done ? <CheckCircle2 className="size-4 shrink-0 text-emerald-500" /> : <Circle className="size-4 shrink-0 text-slate-300" />}
              <span className="truncate">{x.title}</span>
            </Link>
          ))}
        </div>
      </aside>
    </div>
  );
}
