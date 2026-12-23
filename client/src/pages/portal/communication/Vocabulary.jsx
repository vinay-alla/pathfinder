import { useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, PenLine, Trophy, Volume2, XCircle } from "lucide-react";
import { api, post } from "../../../lib/api.js";
import { shuffle } from "../../../lib/shuffle.js";
import { ErrorNote, LoadingButton, MockNote } from "../../../components/ui.jsx";
import Spinner from "../../../components/Spinner.jsx";

function say(text) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

export default function Vocabulary({ onSaved }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState("learn");

  useEffect(() => {
    api("/communication/vocab/daily").then(setData).catch((e) => setError(e.message));
  }, []);

  if (!data) return error ? <ErrorNote error={error} /> : <div className="grid h-40 place-items-center"><Spinner /></div>;

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 font-bold text-ink-900">
            <BookOpen className="size-5 text-ink-600" /> Today's 5 words
          </h2>
          <p className="text-xs text-slate-500">
            {new Date(data.date + "T00:00").toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })} · new words every day
          </p>
        </div>
        <div className="glass flex gap-1 rounded-full p-1">
          <button className={`pill-tab ${mode === "learn" ? "pill-tab-active" : ""}`} onClick={() => setMode("learn")}>
            <PenLine className="size-4" /> Learn & practise
          </button>
          <button className={`pill-tab ${mode === "quiz" ? "pill-tab-active" : ""}`} onClick={() => setMode("quiz")}>
            <Trophy className="size-4" /> Quiz
          </button>
        </div>
      </div>
      <MockNote show={data.mock} />
      {mode === "learn" ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.words.map((w) => (
            <WordCard key={w.word} w={w} />
          ))}
        </div>
      ) : (
        <Quiz words={data.words} onSaved={onSaved} />
      )}
    </div>
  );
}

function WordCard({ w }) {
  const [sentence, setSentence] = useState("");
  const [check, setCheck] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      setCheck(await post("/communication/vocab/check", { word: w.word, meaning: w.meaning, sentence }));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-xl font-extrabold text-ink-900 capitalize">{w.word}</h3>
            <button onClick={() => say(w.word)} className="rounded-lg p-1 text-slate-500 hover:bg-ink-50 hover:text-ink-600" aria-label={`Pronounce ${w.word}`}>
              <Volume2 className="size-4" />
            </button>
          </div>
          <span className="chip bg-slate-100 text-slate-600 italic">{w.partOfSpeech}</span>
        </div>
      </div>
      <p className="text-sm text-slate-700">{w.meaning}</p>
      <p className="rounded-lg border-l-4 border-aqua-500 bg-ink-50/60 px-3 py-2 text-sm text-slate-600 italic">"{w.example}"</p>
      {w.synonyms?.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          Synonyms:
          {w.synonyms.map((s) => (
            <span key={s} className="chip bg-slate-100 text-slate-600">
              {s}
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2 border-t border-slate-100 pt-3">
        <input
          className="input flex-1"
          placeholder={`Use "${w.word}" in your own sentence...`}
          value={sentence}
          onChange={(e) => {
            setSentence(e.target.value);
            setCheck(null);
          }}
          onKeyDown={(e) => e.key === "Enter" && sentence.trim() && submit()}
        />
        <LoadingButton loading={busy} loadingText="" className="btn-primary" onClick={submit} disabled={!sentence.trim()}>
          Check
        </LoadingButton>
      </div>
      <ErrorNote error={error} />
      {check && (
        <div className={`rounded-lg px-3 py-2 text-sm ${check.correct ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>
          <div className="flex items-center gap-1.5 font-semibold">
            {check.correct ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />} {check.feedback}
          </div>
          {check.improved && <div className="mt-1 text-xs">Better: "{check.improved}"</div>}
        </div>
      )}
    </div>
  );
}

// Match each word to its meaning; distractors are the other words' meanings
function Quiz({ words, onSaved }) {
  const questions = useMemo(
    () =>
      words.map((w) => {
        const others = shuffle(words.filter((x) => x.word !== w.word)).slice(0, 3);
        const options = shuffle([w, ...others]).map((x) => x.meaning);
        return { word: w.word, options, answer: w.meaning };
      }),
    [words]
  );
  const [answers, setAnswers] = useState({});
  const [submitted, setSubmitted] = useState(null);
  const [error, setError] = useState("");

  const correct = questions.filter((q) => answers[q.word] === q.answer).length;
  const submit = async () => {
    setError("");
    try {
      const r = await post("/communication/vocab/quiz", { correct, total: questions.length });
      setSubmitted(r.score);
      onSaved?.();
    } catch (e) {
      setError(e.message);
    }
  };

  return (
    <div className="card space-y-5">
      {submitted !== null && (
        <div className="rounded-xl bg-emerald-50 p-4 text-center">
          <div className="text-3xl font-extrabold text-emerald-700">{submitted}%</div>
          <div className="text-sm text-emerald-700">
            {correct} of {questions.length} correct · saved to your progress
          </div>
        </div>
      )}
      {questions.map((q, i) => (
        <div key={q.word}>
          <div className="mb-2 font-semibold text-ink-900">
            {i + 1}. What does <span className="text-ink-600">"{q.word}"</span> mean?
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {q.options.map((o) => {
              const chosen = answers[q.word] === o;
              const reveal = submitted !== null;
              const tone = reveal ? (o === q.answer ? "border-emerald-400 bg-emerald-50" : chosen ? "border-red-300 bg-red-50" : "border-ink-950/10") : chosen ? "border-aqua-500 bg-ink-50 ring-2 ring-aqua-400/30" : "border-ink-950/10 hover:bg-ink-50/60";
              return (
                <button key={o} disabled={reveal} onClick={() => setAnswers({ ...answers, [q.word]: o })} className={`rounded-xl border px-3 py-2.5 text-left text-sm ${tone}`}>
                  {o}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <ErrorNote error={error} />
      {submitted === null && (
        <button className="btn-accent" disabled={Object.keys(answers).length < questions.length} onClick={submit}>
          Submit quiz ({Object.keys(answers).length}/{questions.length} answered)
        </button>
      )}
    </div>
  );
}
