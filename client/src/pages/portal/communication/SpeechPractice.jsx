import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Lightbulb, Mic, RefreshCw, Sparkles, Square, Timer } from "lucide-react";
import { post } from "../../../lib/api.js";
import { useSpeechInput } from "../../../lib/useSpeechInput.js";
import { useCountdown } from "../../../lib/useCountdown.js";
import { ErrorNote, LoadingButton, MockNote } from "../../../components/ui.jsx";

const LIMIT = 120;

export default function SpeechPractice({ onSaved }) {
  const [topic, setTopic] = useState(null);
  const [loadingTopic, setLoadingTopic] = useState(true);
  const [text, setText] = useState("");
  const [deadline, setDeadline] = useState(null); // set while a timed attempt is running
  const [result, setResult] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState("");
  const startedAt = useRef(null);
  const elapsed = useRef(0);
  const textRef = useRef("");
  useLayoutEffect(() => {
    textRef.current = text;
  });
  const speech = useSpeechInput((t) => setText((x) => (x ? `${x} ${t}` : t)));
  const running = deadline !== null;
  // When the 2 minutes are up, analyze automatically
  const left = useCountdown(deadline, LIMIT, () => analyze());

  // First topic on mount
  useEffect(() => {
    let alive = true;
    post("/communication/topic", {})
      .then((t) => alive && setTopic(t))
      .catch((e) => alive && setError(e.message))
      .finally(() => alive && setLoadingTopic(false));
    return () => {
      alive = false;
    };
  }, []);

  const newTopic = async () => {
    setLoadingTopic(true);
    setError("");
    try {
      setTopic(await post("/communication/topic", {}));
      speech.stop();
      setText("");
      setResult(null);
      setDeadline(null);
      elapsed.current = 0;
    } catch (e) {
      setError(e.message);
    } finally {
      setLoadingTopic(false);
    }
  };

  const start = () => {
    setError("");
    setResult(null);
    setText("");
    startedAt.current = Date.now();
    setDeadline(Date.now() + LIMIT * 1000);
    if (!speech.start()) setError("Voice input isn't supported in this browser (try Chrome or Edge). You can type your speech instead; the timer is running.");
  };

  async function analyze() {
    speech.stop();
    if (running) elapsed.current = Math.min(LIMIT, (Date.now() - startedAt.current) / 1000);
    setDeadline(null);
    setAnalyzing(true);
    setError("");
    try {
      // Give the recogniser a moment to deliver its last phrase
      await new Promise((r) => setTimeout(r, 600));
      const r = await post("/communication/speech/analyze", { topic: topic?.topic, transcript: textRef.current, durationSec: elapsed.current });
      setResult(r);
      onSaved?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setAnalyzing(false);
    }
  }

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const mm = Math.floor(left / 60);
  const ss = String(left % 60).padStart(2, "0");

  return (
    <div className="space-y-6">
      <div className="card space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            {topic && <span className="chip bg-aubergine-50 text-aubergine-700 uppercase">{topic.category}</span>}
            <h2 className="mt-2 text-xl font-bold text-aubergine-900">{topic ? topic.topic : "Loading topic..."}</h2>
          </div>
          <LoadingButton loading={loadingTopic} loadingText="Generating..." className="btn-ghost" onClick={newTopic} disabled={running || analyzing}>
            <RefreshCw className="size-4" /> Generate random topic
          </LoadingButton>
        </div>
        {topic?.hints?.length > 0 && (
          <div>
            <div className="label flex items-center gap-1">
              <Lightbulb className="size-3.5 text-amber-500" /> 3 speaking hints for structure
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {topic.hints.map((h, i) => (
                <div key={i} className="rounded-xl border border-aubergine-950/10 bg-white/40 p-3 text-sm">
                  <div className="text-[10px] font-bold text-aubergine-600 uppercase">Hint #{i + 1}</div>
                  {h}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-aubergine-950 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <Timer className={`size-6 ${running ? "text-red-400" : "text-marigold-300"}`} />
            <div>
              <div className="text-[10px] font-semibold text-aubergine-200 uppercase">Remaining time</div>
              <div className={`font-mono text-2xl font-bold ${left <= 15 && running ? "text-red-400" : ""}`}>
                {mm}:{ss}
              </div>
            </div>
            {speech.listening && (
              <span className="chip ml-2 gap-1.5 bg-red-500/20 text-red-300">
                <span className="size-2 animate-pulse rounded-full bg-red-400" /> Listening
              </span>
            )}
          </div>
          {running ? (
            <button className="btn bg-red-500 text-white hover:bg-red-600" onClick={analyze}>
              <Square className="size-4" /> Stop & analyze
            </button>
          ) : (
            <button className="btn-accent" onClick={start} disabled={!topic || analyzing}>
              <Mic className="size-4" /> {result ? "Try again" : "Start 2-min practice"}
            </button>
          )}
        </div>

        <div>
          <div className="flex justify-between">
            <label htmlFor="speech-transcript" className="label">
              Live speech transcript / draft
            </label>
            <span className="text-xs text-slate-500">{words} words</span>
          </div>
          <textarea
            id="speech-transcript"
            className="input h-36 resize-y"
            placeholder="Speak into your microphone, or type your speech here..."
            value={text + (speech.interim ? ` ${speech.interim}` : "")}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
        {!running && text.trim() && !result && (
          <LoadingButton loading={analyzing} loadingText="Analyzing speech..." onClick={analyze}>
            <Sparkles className="size-4" /> Analyze this speech
          </LoadingButton>
        )}
        <ErrorNote error={error} />
      </div>

      {result && <SpeechResult r={result} />}
    </div>
  );
}

function SpeechResult({ r }) {
  const tiles = [
    ["Fluency", r.scores.fluency, "%"],
    ["Confidence", r.scores.confidence, "%"],
    ["Vocabulary", r.scores.vocabulary, "%"],
    ["Clarity", r.scores.clarity, "%"],
    ["Pace (WPM)", r.wpm ?? "–", ""],
  ];
  return (
    <div className="card space-y-5">
      <MockNote show={r.mock} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-aubergine-900">Speech analysis results</h3>
        <span className="chip bg-emerald-50 py-1 text-sm text-emerald-700">Overall score: {r.overall} / 100</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map(([l, v, unit]) => (
          <div key={l} className="rounded-xl border border-aubergine-950/10 p-4">
            <div className="text-[10px] font-semibold text-slate-500 uppercase">{l}</div>
            <div className="mt-1 text-2xl font-extrabold text-aubergine-900">
              {v}
              {v !== "–" && unit}
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        {r.words} words{r.fillerCount ? ` · ${r.fillerCount} filler words (${r.fillers.join(", ")})` : " · no filler words"}
        {r.wpm === null && " · pace needs the timer, so start the 2-min practice to measure it"}
      </p>
      <div className="grid gap-4 md:grid-cols-3">
        <FeedbackBox title="Strengths" items={r.strengths} icon={CheckCircle2} cls="border-emerald-200 bg-emerald-50/60 text-emerald-800" />
        <FeedbackBox title="Weaknesses" items={r.weaknesses} icon={AlertTriangle} cls="border-amber-200 bg-amber-50/60 text-amber-800" />
        <FeedbackBox title="Improvement suggestions" items={r.suggestions} icon={Lightbulb} cls="border-aubergine-200 bg-aubergine-50/60 text-aubergine-800" />
      </div>
    </div>
  );
}

export function FeedbackBox({ title, items = [], icon: Icon, cls }) {
  return (
    <div className={`rounded-xl border p-4 ${cls}`}>
      <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase">
        <Icon className="size-4" /> {title}
      </div>
      {items.length ? (
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {items.map((x, i) => <li key={i}>{x}</li>)}
        </ul>
      ) : (
        <p className="text-sm opacity-70">Nothing flagged.</p>
      )}
    </div>
  );
}
