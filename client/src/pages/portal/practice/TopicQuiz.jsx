import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { api, post } from "../../../lib/api.js";
import { ErrorNote, LoadingButton } from "../../../components/ui.jsx";

// Quiz from our own question bank. The server deals the questions, keeps the answers and the score.
export default function TopicQuiz() {
  const [bank, setBank] = useState(null); // { total, subjects: [{ name, count, best }] }
  const [subjects, setSubjects] = useState(["Data Structures"]);
  const [count, setCount] = useState(10);
  const [quiz, setQuiz] = useState(null); // { id, questions, picks: { [index]: { choice, correct, answerIndex, explanation } }, result }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const loadBank = useCallback(
    () =>
      api("/ai/practice/quiz/subjects")
        .then(setBank)
        .catch((e) => setError(e.message)),
    []
  );
  useEffect(() => {
    loadBank();
  }, [loadBank]);

  const start = async () => {
    setBusy(true);
    setError("");
    try {
      setQuiz({ ...(await post("/ai/practice/quiz", { subjects, count })), picks: {}, result: null });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  if (!quiz)
    return (
      <div className="space-y-5">
        <div className="card space-y-4">
          <h2 className="font-bold text-navy-900">Topic quiz</h2>
          <p className="text-sm text-slate-600">
            {bank ? `${bank.total} questions across ${bank.subjects.length} subjects.` : "Loading subjects..."} Pick subjects; answers are explained right after you choose.
          </p>
          <div className="flex flex-wrap gap-2">
            {(bank?.subjects || []).map(({ name: s, count: size, best }) => {
              const on = subjects.includes(s);
              return (
                <button
                  key={s}
                  aria-pressed={on}
                  onClick={() => setSubjects(on ? subjects.filter((x) => x !== s) : [...subjects, s])}
                  className={`rounded-xl border px-3 py-2 text-left text-sm ${on ? "border-brand-500 bg-blue-50 ring-2 ring-brand-500/20" : "border-slate-200 hover:bg-slate-50"}`}
                >
                  <span className="block font-semibold text-navy-900">{s}</span>
                  <span className="block text-xs text-slate-500">
                    {size} questions{best !== null ? ` · best ${best}%` : ""}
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
            <LoadingButton loading={busy} loadingText="Starting..." className="btn-accent" disabled={!subjects.length || !bank} onClick={start}>
              Start quiz
            </LoadingButton>
          </div>
          <ErrorNote error={error} />
        </div>
      </div>
    );

  const { questions, picks, result } = quiz;
  const answered = Object.keys(picks).length;
  const correct = Object.values(picks).filter((p) => p.correct).length;

  const pick = async (index, choice) => {
    if (picks[index] || busy) return;
    setBusy(true);
    setError("");
    try {
      const { result: final, ...graded } = await post(`/ai/practice/quiz/${quiz.id}/answer`, { index, choice });
      setQuiz((z) => ({ ...z, picks: { ...z.picks, [index]: { choice, ...graded } }, result: final }));
      if (final) loadBank();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm text-slate-500">
            {answered} / {questions.length} answered
          </div>
          <div className="text-2xl font-extrabold text-navy-900">{result ? `${result.score}% score` : `${correct} correct so far`}</div>
        </div>
        <div className="flex gap-2">
          <button className="btn-ghost" onClick={() => setQuiz(null)}>
            {result ? "Change subjects" : "Quit"}
          </button>
          {result && (
            <button className="btn-accent" onClick={start}>
              New quiz
            </button>
          )}
        </div>
      </div>
      <ErrorNote error={error} />
      {questions.map((q, n) => {
        const p = picks[n];
        return (
          <div key={n} className="card space-y-3">
            <div className="text-xs font-semibold text-slate-500">
              {n + 1}. {q.subject}
            </div>
            <div className="font-semibold text-navy-900">{q.question}</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {q.options.map((o, i) => {
                const state = !p ? "" : i === p.answerIndex ? "border-emerald-300 bg-emerald-50" : i === p.choice ? "border-red-300 bg-red-50" : "opacity-60";
                return (
                  <button key={i} disabled={!!p || busy} onClick={() => pick(n, i)} className={`rounded-xl border border-slate-200 px-3 py-2 text-left text-sm hover:bg-slate-50 ${state}`}>
                    {o}
                  </button>
                );
              })}
            </div>
            {p && (
              <p className={`flex items-start gap-2 text-sm ${p.correct ? "text-emerald-700" : "text-red-600"}`}>
                {p.correct ? <CheckCircle2 className="size-4 shrink-0" /> : <XCircle className="size-4 shrink-0" />}
                <span>
                  {p.correct ? "Correct. " : "Not quite. "}
                  <span className="text-slate-600">{p.explanation}</span>
                </span>
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
