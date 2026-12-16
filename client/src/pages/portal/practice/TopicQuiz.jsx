import { useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { QUIZ, QUIZ_SUBJECTS } from "../../../lib/quizBank.js";
import { post } from "../../../lib/api.js";

const KEY = "pf_quiz_history";
const loadHistory = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};

function shuffle(a) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [x[i], x[j]] = [x[j], x[i]];
  }
  return x;
}

// Instant-feedback quiz from the built-in question bank (works offline, no AI needed)
export default function TopicQuiz() {
  const [subjects, setSubjects] = useState(["Data Structures"]);
  const [count, setCount] = useState(10);
  const [quiz, setQuiz] = useState(null); // { questions, picks }
  const [history, setHistory] = useState(loadHistory);

  const start = () => {
    const pool = QUIZ.filter((q) => subjects.includes(q.subject));
    setQuiz({ questions: shuffle(pool).slice(0, count), picks: {} });
  };

  if (!quiz)
    return (
      <div className="space-y-5">
        <div className="card space-y-4">
          <h2 className="font-bold text-navy-900">Topic quiz</h2>
          <p className="text-sm text-slate-600">
            {QUIZ.length} questions across {QUIZ_SUBJECTS.length} subjects. Pick subjects; answers are explained right after you choose.
          </p>
          <div className="flex flex-wrap gap-2">
            {QUIZ_SUBJECTS.map((s) => {
              const on = subjects.includes(s);
              const h = history[s];
              return (
                <button
                  key={s}
                  aria-pressed={on}
                  onClick={() => setSubjects(on ? subjects.filter((x) => x !== s) : [...subjects, s])}
                  className={`rounded-xl border px-3 py-2 text-left text-sm ${on ? "border-brand-500 bg-blue-50 ring-2 ring-brand-500/20" : "border-slate-200 hover:bg-slate-50"}`}
                >
                  <span className="block font-semibold text-navy-900">{s}</span>
                  <span className="block text-xs text-slate-500">
                    {QUIZ.filter((q) => q.subject === s).length} questions{h ? ` · best ${h.best}%` : ""}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select aria-label="Number of questions" className="input w-auto" value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[5, 10, 15, 20].map((n) => (
                <option key={n} value={n}>
                  {n} questions
                </option>
              ))}
            </select>
            <button className="btn-accent" disabled={!subjects.length} onClick={start}>
              Start quiz
            </button>
          </div>
        </div>
      </div>
    );

  const { questions, picks } = quiz;
  const answered = Object.keys(picks).length;
  const correct = questions.filter((q) => picks[q.id] === q.answerIndex).length;
  const done = answered === questions.length;

  const pick = (q, i) => {
    if (picks[q.id] !== undefined) return;
    const next = { ...picks, [q.id]: i };
    setQuiz({ ...quiz, picks: next });
    if (Object.keys(next).length === questions.length) {
      const right = questions.filter((x) => next[x.id] === x.answerIndex).length;
      const pct = Math.round((right / questions.length) * 100);
      const h = { ...history };
      for (const s of new Set(questions.map((x) => x.subject))) h[s] = { best: Math.max(h[s]?.best || 0, pct), last: pct };
      setHistory(h);
      try {
        localStorage.setItem(KEY, JSON.stringify(h));
      } catch {
        /* ignore */
      }
      post("/ai/practice/mcq/submit", { topic: subjects.join(", "), correct: right, total: questions.length }).catch(() => {});
    }
  };

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm text-slate-500">
            {answered} / {questions.length} answered
          </div>
          <div className="text-2xl font-extrabold text-navy-900">{done ? `${Math.round((correct / questions.length) * 100)}% score` : `${correct} correct so far`}</div>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => setQuiz(null)}>
            {done ? "Change subjects" : "Quit"}
          </button>
          {done && (
            <button className="btn-accent" onClick={start}>
              New quiz
            </button>
          )}
        </div>
      </div>
      {questions.map((q, n) => {
        const chosen = picks[q.id];
        return (
          <div key={q.id} className="card space-y-3">
            <div className="text-xs font-semibold text-slate-500">
              {n + 1}. {q.subject}
            </div>
            <div className="font-semibold text-navy-900">{q.question}</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {q.options.map((o, i) => {
                const state = chosen === undefined ? "" : i === q.answerIndex ? "border-emerald-300 bg-emerald-50" : i === chosen ? "border-red-300 bg-red-50" : "opacity-60";
                return (
                  <button key={i} disabled={chosen !== undefined} onClick={() => pick(q, i)} className={`rounded-xl border border-slate-200 px-3 py-2 text-left text-sm hover:bg-slate-50 ${state}`}>
                    {o}
                  </button>
                );
              })}
            </div>
            {chosen !== undefined && (
              <p className={`flex items-start gap-2 text-sm ${chosen === q.answerIndex ? "text-emerald-700" : "text-red-600"}`}>
                {chosen === q.answerIndex ? <CheckCircle2 className="size-4 shrink-0" /> : <XCircle className="size-4 shrink-0" />}
                <span>
                  {chosen === q.answerIndex ? "Correct. " : "Not quite. "}
                  <span className="text-slate-600">{q.explanation}</span>
                </span>
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
