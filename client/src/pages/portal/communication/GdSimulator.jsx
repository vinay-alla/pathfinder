import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Flag, Lightbulb, Mic, MicOff, Send, Sparkles, Users } from "lucide-react";
import { api, post } from "../../../lib/api.js";
import { useStream } from "../../../lib/stream.js";
import StreamStatus, { Cursor } from "../../../components/StreamStatus.jsx";
import { useAuth } from "../../../lib/auth.jsx";
import { useSpeechInput } from "../../../lib/useSpeechInput.js";
import { ErrorNote, LoadingButton, MockNote, ProgressBar } from "../../../components/ui.jsx";
import Spinner from "../../../components/Spinner.jsx";
import { FeedbackBox } from "./SpeechPractice.jsx";

const COLORS = {
  blue: "bg-ink-800",
  violet: "bg-ink-500",
  orange: "bg-aqua-600",
  emerald: "bg-slate-500",
};
const MIN_TURNS = 3;

export default function GdSimulator({ onSaved }) {
  const { user } = useAuth();
  const [meta, setMeta] = useState(null); // { personas, topics }
  const [topicInput, setTopicInput] = useState("");
  const [gd, setGd] = useState(null); // { topic, messages, mock }
  const [draft, setDraft] = useState("");
  const talk = useStream();
  const busy = talk.busy;
  const [evaluating, setEvaluating] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const bottom = useRef(null);
  const speech = useSpeechInput((t) => setDraft((d) => (d ? `${d} ${t}` : t)));

  useEffect(() => {
    api("/communication/gd/personas").then(setMeta).catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [gd?.messages.length, talk.partial]);

  const persona = (id) => meta?.personas.find((p) => p.id === id);
  // What the participants have said so far in the reply that's still arriving
  const said = (partial) => (partial?.messages || []).filter((m) => m.text && persona(m.persona)).map((m) => ({ role: "ai", persona: m.persona, name: persona(m.persona).name, text: m.text }));

  const start = async (typed) => {
    const topic = typed.trim() || meta.topics[Math.floor(Math.random() * meta.topics.length)];
    setError("");
    setResult(null);
    setGd({ topic, messages: [], mock: false });
    try {
      let heard = null;
      const r = await talk.run("/communication/gd/start", { topic }, (p) => (heard = p));
      const messages = r?.messages || said(heard);
      setGd(messages.length ? { topic, messages, mock: !!r?.mock } : null);
    } catch (e) {
      setGd(null);
      setError(e.message);
    }
  };

  const send = async () => {
    const text = draft.trim();
    if (!text) return;
    speech.stop();
    const mine = { role: "user", name: user.name.split(" ")[0], text };
    const messages = [...gd.messages, mine];
    setGd({ ...gd, messages });
    setDraft("");
    setError("");
    try {
      let heard = null;
      // Stopping cuts them off: the discussion keeps what was said up to then
      const r = await talk.run("/communication/gd/turn", { topic: gd.topic, messages }, (p) => (heard = p));
      setGd((g) => g && { ...g, mock: g.mock || !!r?.mock, messages: [...g.messages, ...(r?.messages || said(heard))] });
    } catch (e) {
      setError(e.message);
    }
  };

  const evaluate = async () => {
    speech.stop();
    setEvaluating(true);
    setError("");
    try {
      setResult(await post("/communication/gd/evaluate", { topic: gd.topic, messages: gd.messages }));
      onSaved?.();
    } catch (e) {
      setError(e.message);
    } finally {
      setEvaluating(false);
    }
  };

  if (!meta) return error ? <ErrorNote error={error} /> : <div className="grid h-40 place-items-center"><Spinner /></div>;

  const myTurns = gd?.messages.filter((m) => m.role === "user").length || 0;

  const personaCards = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {meta.personas.map((p) => (
        <div key={p.id} className="glass rounded-2xl p-3">
          <div className="flex items-center gap-2">
            <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold text-white ${COLORS[p.color]}`}>{p.name[0]}</span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-ink-900">{p.name}</div>
              <div className="truncate text-[11px] text-slate-600">{p.title}</div>
            </div>
          </div>
          <p className="mt-2 line-clamp-3 text-[11px] text-slate-600">{p.focus}</p>
        </div>
      ))}
    </div>
  );

  if (!gd)
    return (
      <div className="space-y-6">
        <div className="card space-y-4">
          <div className="flex items-center gap-2">
            <Users className="size-5 text-ink-600" />
            <h2 className="font-bold text-ink-900">Group discussion simulator</h2>
          </div>
          <p className="text-sm text-slate-500">
            Debate with 4 AI participants who hold different opinions. Speak at least {MIN_TURNS} times, respond to others by name, then end the GD for a
            scored evaluation.
          </p>
          {personaCards}
          <label className="block">
            <span className="label">Topic</span>
            <input className="input" placeholder="Type your own topic, or pick one below" value={topicInput} onChange={(e) => setTopicInput(e.target.value)} />
          </label>
          <div className="flex flex-wrap gap-2">
            {meta.topics.map((t) => (
              <button key={t} onClick={() => setTopicInput(t)} className={`rounded-full border px-3 py-1.5 text-xs ${topicInput === t ? "border-aqua-500 bg-ink-50 text-ink-700" : "border-ink-950/10 hover:bg-ink-50/60"}`}>
                {t}
              </button>
            ))}
          </div>
          <ErrorNote error={error} />
          <LoadingButton loading={busy} loadingText="Gathering participants..." className="btn-accent" onClick={() => start(topicInput)}>
            <Sparkles className="size-4" /> {topicInput.trim() ? "Start discussion" : "Start with a random topic"}
          </LoadingButton>
        </div>
      </div>
    );

  return (
    <div className="space-y-6">
      <div className="card space-y-4">
        <MockNote show={gd.mock} />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <span className="label">GD topic</span>
            <h2 className="text-lg font-bold text-ink-900">{gd.topic}</h2>
          </div>
          <span className="chip bg-emerald-50 text-emerald-700">
            <span className="mr-1.5 size-2 rounded-full bg-emerald-500" /> All personas active
          </span>
        </div>
        {personaCards}
      </div>

      <div className="card space-y-3">
        <div className="max-h-[28rem] space-y-3 overflow-y-auto pr-1">
          {[...gd.messages, ...(busy ? said(talk.partial) : [])].map((m, i, all) =>
            m.role === "user" ? (
              <div key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-ink-600 px-4 py-3 text-sm text-white">
                <div className="mb-0.5 text-[10px] font-bold opacity-80">You</div>
                {m.text}
              </div>
            ) : (
              <div key={i} className="flex max-w-[85%] gap-3">
                <span className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold text-white ${COLORS[persona(m.persona)?.color] || "bg-slate-400"}`}>{m.name[0]}</span>
                <div className="rounded-2xl rounded-tl-sm border border-ink-950/10 bg-white/50 px-4 py-3 text-sm">
                  <div className="mb-0.5 flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink-900">{m.name}</span>
                    <span className="chip bg-white text-[10px] text-slate-500">{persona(m.persona)?.title}</span>
                  </div>
                  {m.text}
                  {busy && i === all.length - 1 && <Cursor />}
                </div>
              </div>
            )
          )}
          {busy && (
            <StreamStatus label="Participants are responding" onStop={talk.stop} />
          )}
          <div ref={bottom} />
        </div>

        {!result && (
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <div className="flex items-center justify-between">
              <span className="label mb-0">Speak or type your argument</span>
              {speech.listening && <span className="flex items-center gap-1 text-xs text-red-500"><Mic className="size-3.5" /> Listening to your speech...</span>}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                className={speech.listening ? "btn bg-red-500 text-white" : "btn-ghost"}
                onClick={() => (speech.listening ? speech.stop() : speech.start() || setError("Voice input isn't supported in this browser. Try Chrome or Edge, or type."))}
              >
                {speech.listening ? <MicOff className="size-4" /> : <Mic className="size-4" />} {speech.listening ? "Stop mic" : "Speak"}
              </button>
              <input
                className="input flex-1"
                placeholder="Make your point, or respond to someone by name..."
                value={draft + (speech.interim ? ` ${speech.interim}` : "")}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !busy && send()}
              />
              <button className="btn bg-ink-600 text-white hover:bg-ink-700" onClick={send} disabled={busy || !draft.trim()}>
                <Send className="size-4" /> Send
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-slate-500">
                Your contributions: <b>{myTurns}</b>
                {myTurns < MIN_TURNS && ` (make at least ${MIN_TURNS} for a fair evaluation)`}
              </span>
              <div className="flex gap-2">
                <button className="btn-ghost text-xs" onClick={() => (talk.stop(), setGd(null))}>
                  Leave
                </button>
                <LoadingButton loading={evaluating} loadingText="Evaluating..." className="btn-primary text-xs" onClick={evaluate} disabled={myTurns === 0 || busy}>
                  <Flag className="size-4" /> End GD & evaluate
                </LoadingButton>
              </div>
            </div>
          </div>
        )}
        <ErrorNote error={error} />
      </div>

      {result && (
        <div className="card space-y-5">
          <MockNote show={result.mock} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-lg font-bold text-ink-900">GD performance</h3>
            <span className="chip bg-emerald-50 py-1 text-sm text-emerald-700">Overall: {result.overall} / 100</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["Participation", result.scores.participation],
              ["Relevance", result.scores.relevance],
              ["Argument quality", result.scores.argumentQuality],
              ["Engagement", result.scores.engagement],
              ["Communication", result.scores.communication],
            ].map(([l, v]) => (
              <div key={l}>
                <div className="mb-1 flex justify-between text-sm">
                  <span className="text-slate-600">{l}</span>
                  <span className="font-semibold text-ink-900">{v}</span>
                </div>
                <ProgressBar value={v} />
              </div>
            ))}
          </div>
          {result.bestPoint && (
            <div className="rounded-xl border border-ink-100 bg-ink-50/60 p-4 text-sm">
              <div className="mb-1 text-xs font-bold text-ink-700">Your strongest point</div>"{result.bestPoint}"
            </div>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <FeedbackBox title="Strengths" items={result.strengths} icon={CheckCircle2} cls="border-emerald-200 bg-emerald-50/60 text-emerald-800" />
            <FeedbackBox title="Improve next time" items={result.improvements} icon={Lightbulb} cls="border-amber-200 bg-amber-50/60 text-amber-800" />
          </div>
          <button
            className="btn-accent"
            onClick={() => {
              setGd(null);
              setResult(null);
              setTopicInput("");
            }}
          >
            Start a new GD
          </button>
        </div>
      )}
    </div>
  );
}
