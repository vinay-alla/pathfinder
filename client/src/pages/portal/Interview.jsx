import { useEffect, useRef, useState } from "react";
import { useCountdown } from "../../lib/useCountdown.js";
import { Clock, Mic, MicOff, Send, Sparkles, Volume2, X } from "lucide-react";
import { post } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import { ROLES } from "../../lib/constants.js";
import { ErrorNote, LoadingButton, MockNote, PageHeader, Select } from "../../components/ui.jsx";

const MODES = [
  { id: "Technical", desc: "System design, debugging, algorithms & tech stack" },
  { id: "HR", desc: "Career fit, motivation, background & self-awareness" },
  { id: "Behavioral", desc: "STAR format past scenarios, teamwork & leadership" },
  { id: "Full Panel", desc: "Integrated mix of Technical + HR + Behavioral" },
];
const DIFFS = ["Easy", "Medium", "Hard"];

const SpeechRecognition = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);

export default function Interview() {
  const { user } = useAuth();
  const [cfg, setCfg] = useState({ mode: "HR", difficulty: "Medium", count: 3, seconds: 120, role: user.targetRole || ROLES[3] });
  const [session, setSession] = useState(null); // { questions, mock }
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const start = async () => {
    setLoading(true);
    setError("");
    try {
      const r = await post("/ai/interview/questions", cfg);
      setSession({ questions: r.questions || [], mock: r._mock });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader tag="AI Mock Interview" title="AI Mock Interview Engine" subtitle="Strict, adaptive HR, technical, behavioral and full-panel interview simulation tailored to your target role." />
      {session ? (
        <Room cfg={cfg} session={session} onExit={() => setSession(null)} />
      ) : (
        <div className="card space-y-6">
          <div>
            <h2 className="font-bold text-aubergine-900">Configure interview parameters</h2>
            <p className="text-sm text-slate-500">The AI interviewer adapts to your answers and gives rigorous real-world feedback.</p>
          </div>
          <div>
            <span className="label">1. Select interview mode</span>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setCfg({ ...cfg, mode: m.id })}
                  className={`rounded-xl border p-4 text-left ${cfg.mode === m.id ? "border-transparent bg-gradient-to-br from-aubergine-800 to-aubergine-600 text-white ring-2 ring-marigold-400" : "border-aubergine-950/10 hover:bg-aubergine-50/60"}`}
                >
                  <div className="font-semibold">{m.id} Round</div>
                  <div className={`mt-1 text-xs ${cfg.mode === m.id ? "text-aubergine-100" : "text-slate-500"}`}>{m.desc}</div>
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">2. Difficulty level</span>
            <div className="grid grid-cols-3 gap-3">
              {DIFFS.map((d) => (
                <button key={d} onClick={() => setCfg({ ...cfg, difficulty: d })} className={`rounded-xl border py-2.5 text-sm font-medium ${cfg.difficulty === d ? "border-aubergine-900 bg-aubergine-900 text-white" : "border-aubergine-950/10"}`}>
                  {d} Level
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="Primary questions" value={cfg.count} onChange={(v) => setCfg({ ...cfg, count: Number(v) })} options={[3, 5, 7].map((n) => [n, `${n} Primary Questions`])} />
            <Select label="Timer per question" value={cfg.seconds} onChange={(v) => setCfg({ ...cfg, seconds: Number(v) })} options={[60, 120, 180].map((n) => [n, `${n} seconds`])} />
            <Select label="Target role" value={cfg.role} onChange={(v) => setCfg({ ...cfg, role: v })} options={ROLES} />
          </div>
          <ErrorNote error={error} />
          <LoadingButton loading={loading} loadingText="Generating questions..." className="btn-accent" onClick={start}>
            <Sparkles className="size-4" /> Start interview
          </LoadingButton>
        </div>
      )}
    </div>
  );
}

function Room({ cfg, session, onExit }) {
  // Each turn is a primary question, optionally followed by one AI follow-up
  const [queue, setQueue] = useState(session.questions.map((q) => ({ ...q, primary: true })));
  const [i, setI] = useState(0);
  const [answer, setAnswer] = useState("");
  const [results, setResults] = useState([]);
  const [deadline, setDeadline] = useState(() => Date.now() + cfg.seconds * 1000);
  const [listening, setListening] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [finished, setFinished] = useState(false);
  const rec = useRef(null);

  const q = queue[i];

  // Read each new question aloud
  useEffect(() => {
    if (!finished) speak(q.question);
  }, [q.question, finished]);

  useEffect(() => () => rec.current?.stop(), []);

  const toggleMic = () => {
    if (!SpeechRecognition) return setError("Voice input isn't supported in this browser. Try Chrome or Edge, or type your answer.");
    if (listening) return rec.current?.stop();
    const r = new SpeechRecognition();
    r.continuous = true;
    r.interimResults = false;
    r.lang = "en-IN";
    const base = answer ? answer + " " : "";
    let spoken = "";
    r.onresult = (e) => {
      for (let k = e.resultIndex; k < e.results.length; k++) if (e.results[k].isFinal) spoken += e.results[k][0].transcript + " ";
      setAnswer(base + spoken.trim());
    };
    r.onend = () => setListening(false);
    r.start();
    rec.current = r;
    setListening(true);
  };

  const submit = async () => {
    rec.current?.stop();
    setBusy(true);
    setError("");
    try {
      const fb = await post("/ai/interview/evaluate", { question: q.question, answer: answer || "(no answer)", mode: cfg.mode, role: cfg.role });
      const nextResults = [...results, { question: q.question, answer, ...fb }];
      setResults(nextResults);
      let nextQueue = queue;
      // Insert one follow-up after a primary question when the AI suggests it
      if (q.primary && fb.followUp) {
        nextQueue = [...queue.slice(0, i + 1), { question: fb.followUp, primary: false }, ...queue.slice(i + 1)];
        setQueue(nextQueue);
      }
      setAnswer("");
      if (i + 1 < nextQueue.length) {
        setI(i + 1);
        setDeadline(Date.now() + cfg.seconds * 1000);
      }
      else {
        setFinished(true);
        post("/ai/interview/complete", { mode: cfg.mode, scores: nextResults.map((r) => r.score) }).catch(() => {});
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  // Time's up: submit whatever has been answered so far
  const left = useCountdown(finished ? null : deadline, cfg.seconds, () => {
    if (!busy) submit();
  });

  if (finished) {
    const avg = results.reduce((a, r) => a + r.score, 0) / results.length;
    return (
      <div className="space-y-4">
        <div className="card text-center">
          <div className="label">Interview complete · {cfg.mode} round</div>
          <div className="text-5xl font-extrabold text-aubergine-900">{avg.toFixed(1)}/10</div>
          <button className="btn-primary mt-4" onClick={onExit}>
            Start a new interview
          </button>
        </div>
        {results.map((r, k) => (
          <div key={k} className="card space-y-3">
            <div className="flex items-start justify-between gap-4">
              <h3 className="font-semibold text-aubergine-900">
                Q{k + 1}. {r.question}
              </h3>
              <span className="chip shrink-0 bg-aubergine-50 text-aubergine-700">{r.score}/10</span>
            </div>
            <p className="rounded-lg bg-white/50 p-3 text-sm text-slate-600 italic">{r.answer || "No answer"}</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <List title="Strengths" items={r.strengths} tone="text-emerald-700!" />
              <List title="Improve" items={r.improvements} tone="text-amber-700!" />
            </div>
            <div className="rounded-lg border border-aubergine-100 bg-aubergine-50/50 p-3 text-sm">
              <b className="text-aubergine-900">Model answer: </b>
              {r.modelAnswer}
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="card space-y-4 lg:col-span-2">
        <MockNote show={session.mock} />
        <div className="flex items-center justify-between text-xs">
          <span className="chip bg-aubergine-50 text-aubergine-700">
            {cfg.mode} Round · {q.primary ? `Question ${queue.slice(0, i + 1).filter((x) => x.primary).length}` : "Follow-up"}
          </span>
          <div className="flex items-center gap-3">
            <span className={`flex items-center gap-1 font-semibold ${left < 20 ? "text-red-600" : "text-slate-500"}`}>
              <Clock className="size-3.5" /> {left}s
            </span>
            <button className="flex items-center gap-1 text-slate-500 hover:text-red-600" onClick={onExit}>
              End session <X className="size-3.5" />
            </button>
          </div>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-aubergine-950 to-aubergine-800 p-6 text-white">
          <div className="mb-3 flex items-center justify-between text-xs font-bold text-marigold-300 uppercase">
            Strict AI interviewer ({cfg.difficulty})
            <button onClick={() => speak(q.question)} aria-label="Read question aloud">
              <Volume2 className="size-4" />
            </button>
          </div>
          <p className="text-xl font-bold">"{q.question}"</p>
        </div>
        <label className="block">
          <span className="label">Your answer (voice dictation / text input)</span>
          <textarea className="input h-44 resize-y" placeholder="Type your response or click 'Start voice answer' to dictate..." value={answer} onChange={(e) => setAnswer(e.target.value)} />
        </label>
        <ErrorNote error={error} />
        <div className="flex flex-wrap justify-between gap-3">
          <button className={listening ? "btn bg-red-500 text-white" : "btn-ghost"} onClick={toggleMic}>
            {listening ? <MicOff className="size-4" /> : <Mic className="size-4" />}
            {listening ? "Stop listening" : "Start voice answer"}
          </button>
          <LoadingButton loading={busy} loadingText="Evaluating..." className="btn-accent" onClick={submit}>
            <Send className="size-4" /> Submit answer
          </LoadingButton>
        </div>
      </div>

      <div className="card h-fit space-y-3">
        <h3 className="font-bold text-aubergine-900">Question timeline</h3>
        {queue.map((x, k) => (
          <div
            key={k}
            className={`rounded-xl p-3 text-xs ${k === i ? "bg-aubergine-600 text-white" : k < i ? "bg-emerald-50 text-emerald-800" : "bg-white/50 text-slate-500"}`}
          >
            <div className="font-semibold">{x.primary ? "Question" : "↳ Follow-up"}</div>
            <div className="line-clamp-2">{x.question}</div>
            {results[k] && <div className="mt-1 font-bold">Score {results[k].score}/10</div>}
          </div>
        ))}
        <div className="rounded-xl bg-aubergine-900 p-3 text-xs text-aubergine-100">
          <div className="font-semibold text-marigold-300">Adaptive AI engine</div>
          Follow-ups fire when your answer lacks accuracy or detail.
        </div>
      </div>
    </div>
  );
}

function List({ title, items = [], tone }) {
  return (
    <div>
      <div className={`label ${tone}`}>{title}</div>
      <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
        {items.map((x) => <li key={x}>{x}</li>)}
      </ul>
    </div>
  );
}

function speak(text) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.rate = 1;
  window.speechSynthesis.speak(u);
}
