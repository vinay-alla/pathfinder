import { useCallback, useEffect, useState } from "react";
import { Check, Languages, Mic, Volume2 } from "lucide-react";
import { ALL_LANGUAGES, phrasesFor } from "../../../lib/languages.js";
import { canListen, canSpeak, listenOnce, pronunciationScore, speak } from "../../../lib/speech.js";
import { shuffle } from "../../../lib/shuffle.js";
import { ErrorNote, ProgressBar, Waiting } from "../../../components/ui.jsx";
import { api } from "../../../lib/api.js";

// Progress is saved to the account. Older versions kept it in this browser; that is moved over once.
const OLD_KEY = "pf_language_studio";
const readOld = () => {
  try {
    return JSON.parse(localStorage.getItem(OLD_KEY));
  } catch {
    return null;
  }
};
const put = (lang, body) => api(`/communication/languages/${lang}`, { method: "PUT", body });

async function loadProgress() {
  let s = await api("/communication/languages");
  const old = readOld();
  if (old) {
    for (const [lang, scores] of Object.entries(old))
      if (lang !== "_last" && scores && typeof scores === "object")
        for (const [i, score] of Object.entries(scores)) if (Number(score) > (s.scores[lang]?.[i] || 0)) s = await put(lang, { index: Number(i), score: Number(score) }).catch(() => s);
    if (old._last && !s.last) s = await put(old._last, {}).catch(() => s);
    localStorage.removeItem(OLD_KEY);
  }
  return s;
}
const MASTERED = 70; // pronunciation score that counts a phrase as mastered

/** Learn everyday and workplace phrases in 12 languages: listen, speak, get scored, quiz. */
export default function LanguageStudio() {
  const [progress, setProgress] = useState(null); // { [langId]: { [phraseIndex]: bestScore } }
  const [langId, setLangId] = useState("hi");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const load = useCallback(() => {
    return loadProgress()
      .then((s) => {
        setProgress(s.scores);
        if (ALL_LANGUAGES.some((l) => l.id === s.last)) setLangId(s.last);
      })
      .catch((e) => setLoadError(`Couldn't load your saved progress. ${e.message}`));
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const [mode, setMode] = useState("learn");
  const saved = progress || {};
  const lang = ALL_LANGUAGES.find((l) => l.id === langId);
  const phrases = phrasesFor(langId);
  const mine = saved[langId] || {};
  const mastered = phrases.filter((_, i) => (mine[i] || 0) >= MASTERED).length;

  const choose = (id) => {
    setLangId(id);
    put(id, {}).catch(() => {});
  };
  const saveScore = (i, score) => {
    setProgress((p) => ({ ...p, [langId]: { ...p?.[langId], [i]: Math.max(p?.[langId]?.[i] || 0, score) } }));
    put(langId, { index: i, score }).catch((e) => setError(`Your score wasn't saved. ${e.message}`));
  };

  return (
    <div className="space-y-5">
      <ErrorNote error={error} />
      {!progress && <Waiting error={loadError} onRetry={() => (setLoadError(""), load())} className="h-12" />}
      <div className="card space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-bold text-navy-900">
            <Languages className="size-5 text-brand-600" /> Language Studio
          </h2>
          <span className="text-xs text-slate-500">Listen, repeat and get a pronunciation score. Progress is saved to your account.</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {ALL_LANGUAGES.map((l) => {
            const p = saved[l.id] || {};
            const done = Object.values(p).filter((s) => s >= MASTERED).length;
            return (
              <button
                key={l.id}
                aria-pressed={l.id === langId}
                onClick={() => choose(l.id)}
                className={`rounded-xl border px-3 py-2 text-left text-sm ${l.id === langId ? "border-brand-500 bg-ink-50 ring-2 ring-brand-500/20" : "border-slate-200 hover:bg-slate-50"}`}
              >
                <span className="block font-semibold text-navy-900">{l.native}</span>
                <span className="block text-[11px] text-slate-600">
                  {l.name}
                  {done ? ` · ${done}✓` : ""}
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="min-w-48 flex-1">
            <ProgressBar value={Math.round((mastered / phrases.length) * 100)} color="bg-emerald-500" />
          </div>
          <span className="text-sm font-semibold text-navy-900">
            {mastered} / {phrases.length} phrases mastered
          </span>
          <div className="flex gap-1 rounded-full bg-slate-100 p-1 text-xs font-semibold">
            {["learn", "quiz"].map((m) => (
              <button key={m} onClick={() => setMode(m)} className={`rounded-full px-3 py-1 capitalize ${mode === m ? "bg-navy-900 text-white" : "text-slate-600"}`}>
                {m}
              </button>
            ))}
          </div>
        </div>
        {(!canListen || !canSpeak) && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
            Listening and speaking checks work best in Chrome or Edge. Voices for some languages depend on what your device has installed.
          </p>
        )}
      </div>

      {mode === "learn" ? (
        <div className="grid gap-3 md:grid-cols-2">
          {phrases.map((p, i) => (
            <PhraseCard key={`${langId}-${i}`} p={p} voice={lang.voice} best={mine[i] || 0} onScore={(s) => saveScore(i, s)} />
          ))}
        </div>
      ) : (
        <Quiz key={langId} phrases={phrases} voice={lang.voice} />
      )}
    </div>
  );
}

function PhraseCard({ p, voice, best, onScore }) {
  const [state, setState] = useState({ busy: false, heard: "", score: null, error: "" });
  const tryIt = async () => {
    setState({ busy: true, heard: "", score: null, error: "" });
    try {
      const heard = await listenOnce(voice);
      const score = pronunciationScore(p.text, heard);
      setState({ busy: false, heard: heard.split("|")[0], score, error: "" });
      if (heard) onScore(score);
    } catch (e) {
      setState({ busy: false, heard: "", score: null, error: e.message });
    }
  };
  return (
    <div className="card space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div lang={voice}>
          <div className="text-lg font-bold text-navy-900">{p.text}</div>
          {p.guide && <div className="text-sm text-brand-600 italic">{p.guide}</div>}
          <div className="text-xs text-slate-500">{p.meaning}</div>
        </div>
        {best >= MASTERED && (
          <span className="chip gap-1 bg-emerald-50 text-emerald-700">
            <Check className="size-3" /> {best}
          </span>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="btn-ghost text-xs" onClick={() => speak(p.text, voice)} disabled={!canSpeak}>
          <Volume2 className="size-4" /> Listen
        </button>
        <button className="btn-ghost text-xs" onClick={() => speak(p.text, voice, 0.6)} disabled={!canSpeak}>
          Slow
        </button>
        <button className="btn-accent text-xs" onClick={tryIt} disabled={!canListen || state.busy}>
          <Mic className={`size-4 ${state.busy ? "animate-pulse" : ""}`} /> {state.busy ? "Listening..." : "Say it"}
        </button>
      </div>
      {state.error && <p className="text-xs text-red-700">{state.error}</p>}
      {state.score !== null && (
        <p className={`text-xs ${state.score >= MASTERED ? "text-emerald-700" : "text-amber-700"}`} role="status">
          Score <b>{state.score}/100</b>
          {state.heard ? <> · heard “{state.heard}”</> : " · nothing recognised"}
          {state.score < MASTERED && " · listen once more and try again"}
        </p>
      )}
    </div>
  );
}

function Quiz({ phrases, voice }) {
  const [qs] = useState(() =>
    shuffle(phrases.map((p, i) => i))
      .slice(0, 8)
      .map((i) => ({ i, options: shuffle([i, ...shuffle(phrases.map((_, j) => j).filter((j) => j !== i)).slice(0, 3)]) }))
  );
  const [picks, setPicks] = useState({});
  const answered = Object.keys(picks).length;
  const correct = qs.filter((q, n) => picks[n] === q.i).length;
  return (
    <div className="space-y-3">
      <div className="card flex items-center justify-between">
        <span className="text-sm text-slate-600">
          Pick the phrase that means… ({answered}/{qs.length})
        </span>
        {answered === qs.length && <span className="text-lg font-extrabold text-navy-900">{Math.round((correct / qs.length) * 100)}%</span>}
      </div>
      {qs.map((q, n) => (
        <div key={n} className="card space-y-2">
          <div className="font-semibold text-navy-900">
            {n + 1}. “{phrases[q.i].meaning}”
          </div>
          <div className="grid gap-2 sm:grid-cols-2" lang={voice}>
            {q.options.map((o) => {
              const chosen = picks[n];
              const cls = chosen === undefined ? "" : o === q.i ? "border-emerald-300 bg-emerald-50" : o === chosen ? "border-red-300 bg-red-50" : "opacity-60";
              return (
                <button
                  key={o}
                  disabled={chosen !== undefined}
                  onClick={() => {
                    setPicks({ ...picks, [n]: o });
                    if (o === q.i) speak(phrases[o].text, voice);
                  }}
                  className={`rounded-xl border border-slate-200 px-3 py-2 text-left text-sm hover:bg-slate-50 ${cls}`}
                >
                  {phrases[o].text}
                  {phrases[o].guide && <span className="block text-xs text-slate-500">{phrases[o].guide}</span>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
