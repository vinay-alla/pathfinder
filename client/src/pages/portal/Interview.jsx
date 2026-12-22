import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useCountdown } from "../../lib/useCountdown.js";
import { Clock, Mic, MicOff, Send, Sparkles, Trash2, Volume2, X } from "lucide-react";
import { api, post } from "../../lib/api.js";
import { useStream } from "../../lib/stream.js";
import StreamStatus, { Cursor } from "../../components/StreamStatus.jsx";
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
  const [session, setSession] = useState(null); // the interview as the server stores it
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [history, setHistory] = useState(null);

  const loadHistory = useCallback(
    () =>
      api("/ai/interviews")
        .then((d) => setHistory(d.interviews))
        .catch((e) => setError(e.message)),
    []
  );
  useEffect(() => {
    loadHistory();
  }, [loadHistory]);
  // Linked from the Progress page: open that interview's review
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const id = params.get("id");
    if (!id) return;
    setParams({}, { replace: true });
    api(`/ai/interviews/${id}`).then(setSession).catch((e) => setError(e.message));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const open = async (id) => {
    setError("");
    try {
      setSession(await api(`/ai/interviews/${id}`));
    } catch (e) {
      setError(e.message);
    }
  };
  const remove = async (id) => {
    try {
      await api(`/ai/interviews/${id}`, { method: "DELETE" });
      setHistory((h) => h.filter((x) => x.id !== id));
    } catch (e) {
      setError(e.message);
    }
  };
  const exit = () => {
    setSession(null);
    loadHistory();
  };

  const start = async () => {
    setLoading(true);
    setError("");
    try {
      const r = await post("/ai/interview/questions", cfg);
      setSession({ id: r.id, mode: cfg.mode, difficulty: cfg.difficulty, role: cfg.role, mock: r._mock, answered: 0, finishedAt: null, turns: r.questions });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader tag="AI Mock Interview" title="AI Mock Interview Engine" subtitle="Strict, adaptive HR, technical, behavioral and full-panel interview simulation tailored to your target role." />
      {session?.finishedAt ? (
        <Review interview={session} onExit={exit} />
      ) : session ? (
        <Room key={session.id} seconds={cfg.seconds} session={session} onExit={exit} onFinished={setSession} />
      ) : (
        <>
        <div className="card space-y-6">
          <div>
            <h2 className="font-bold text-ink-900">Configure interview parameters</h2>
            <p className="text-sm text-slate-500">The AI interviewer adapts to your answers and gives rigorous real-world feedback.</p>
          </div>
          <div>
            <span className="label">1. Select interview mode</span>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  onClick={() => setCfg({ ...cfg, mode: m.id })}
                  className={`rounded-xl border p-4 text-left ${cfg.mode === m.id ? "border-transparent bg-gradient-to-br from-ink-800 to-ink-600 text-white ring-2 ring-aqua-400" : "border-ink-950/10 hover:bg-ink-50/60"}`}
                >
                  <div className="font-semibold">{m.id} Round</div>
                  <div className={`mt-1 text-xs ${cfg.mode === m.id ? "text-ink-100" : "text-slate-500"}`}>{m.desc}</div>
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="label">2. Difficulty level</span>
            <div className="grid grid-cols-3 gap-3">
              {DIFFS.map((d) => (
                <button key={d} onClick={() => setCfg({ ...cfg, difficulty: d })} className={`rounded-xl border py-2.5 text-sm font-medium ${cfg.difficulty === d ? "border-ink-900 bg-ink-900 text-white" : "border-ink-950/10"}`}>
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
        <History items={history} onOpen={open} onRemove={remove} />
        </>
      )}
    </div>
  );
}

function Room({ seconds, session, onExit, onFinished }) {
  // The server owns the questions and answers, so a refresh or a closed tab never loses an interview
  const [turns, setTurns] = useState(session.turns);
  const [i, setI] = useState(session.answered);
  const [answer, setAnswer] = useState("");
  const [mock, setMock] = useState(session.mock);
  const [deadline, setDeadline] = useState(() => Date.now() + seconds * 1000);
  const [listening, setListening] = useState(false);
  const reply = useStream();
  const busy = reply.busy;
  const [error, setError] = useState("");
  const rec = useRef(null);

  const q = turns[i];

  // Read each new question aloud
  useEffect(() => {
    speak(q.question);
  }, [q.question]);

  useEffect(
    () => () => {
      rec.current?.stop();
      window.speechSynthesis?.cancel();
    },
    []
  );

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

  // Picks up from what the server has, for when an answer was saved but this page never heard back
  const resync = async () => {
    const s = await api(`/ai/interviews/${session.id}`);
    if (s.answered === i) return false;
    if (s.finishedAt) onFinished(s);
    setAnswer("");
    setTurns(s.turns);
    setMock(s.mock);
    setI(Math.min(s.answered, s.turns.length - 1));
    return true;
  };

  const submit = async () => {
    rec.current?.stop();
    setError("");
    try {
      const result = await reply.run("/ai/interview/evaluate", { id: session.id, index: i, answer: answer.trim() || "(no answer)" });
      setDeadline(Date.now() + seconds * 1000);
      if (!result) {
        if (!(await resync())) setError("Stopped. Your answer wasn't graded, so you can edit it and submit again.");
        return;
      }
      const { strengths, improvements, modelAnswer, ...fb } = result;
      const next = turns.map((t, k) => (k === i ? { ...t, answer, score: fb.score, feedback: { strengths, improvements, modelAnswer } } : t));
      if (fb.followUp) next.splice(i + 1, 0, { question: fb.followUp, primary: false });
      setTurns(next);
      setMock(mock || fb._mock);
      setAnswer("");
      if (fb.done) return onFinished({ ...session, turns: next, answered: next.length, score: fb.total, mock: !fb.counted, finishedAt: new Date().toISOString() });
      setI(i + 1);
    } catch (e) {
      setDeadline(Date.now() + seconds * 1000);
      if (/already answered/.test(e.message)) return resync().catch((x) => setError(x.message));
      setError(e.message);
    }
  };

  // Time's up: submit whatever has been answered so far
  const left = useCountdown(busy ? null : deadline, seconds, () => {
    if (!busy) submit();
  });

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="card space-y-4 lg:col-span-2">
        <MockNote show={mock} />
        <div className="flex items-center justify-between text-xs">
          <span className="chip bg-ink-50 text-ink-700">
            {session.mode} Round · {q.primary ? `Question ${turns.slice(0, i + 1).filter((x) => x.primary).length}` : "Follow-up"}
          </span>
          <div className="flex items-center gap-3">
            <span className={`flex items-center gap-1 font-semibold ${left < 20 ? "text-red-700" : "text-slate-500"}`}>
              <Clock className="size-3.5" /> {left}s
            </span>
            <button className="flex items-center gap-1 text-slate-500 hover:text-red-700" onClick={onExit}>
              Save and leave <X className="size-3.5" />
            </button>
          </div>
        </div>
        <div className="rounded-2xl bg-gradient-to-br from-ink-950 to-ink-800 p-6 text-white">
          <div className="mb-3 flex items-center justify-between text-xs font-bold text-aqua-300">
            Strict AI interviewer ({session.difficulty})
            <button onClick={() => speak(q.question)} aria-label="Read question aloud">
              <Volume2 className="size-4" />
            </button>
          </div>
          <p className="text-xl font-bold">"{q.question}"</p>
          {busy && (
            <div className="mt-4 space-y-3 border-t border-white/15 pt-4">
              <StreamStatus label={reply.partial?.followUp ? "Asking a follow-up while grading your answer" : "Listening to your answer"} onStop={reply.stop} dark />
              {reply.partial?.followUp && (
                <p className="text-lg font-semibold" data-testid="live-follow-up">
                  {reply.partial.followUp}
                  <Cursor />
                </p>
              )}
            </div>
          )}
        </div>
        <label className="block">
          <span className="label">Your answer (voice dictation / text input)</span>
          <textarea className="input h-44 resize-y" disabled={busy} placeholder="Type your response or click 'Start voice answer' to dictate..." value={answer} onChange={(e) => setAnswer(e.target.value)} />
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
        <h3 className="font-bold text-ink-900">Question timeline</h3>
        {turns.map((x, k) => (
          <div
            key={k}
            className={`rounded-xl p-3 text-xs ${k === i ? "bg-ink-600 text-white" : k < i ? "bg-emerald-50 text-emerald-800" : "bg-white/50 text-slate-500"}`}
          >
            <div className="font-semibold">{x.primary ? "Question" : "↳ Follow-up"}</div>
            <div className="line-clamp-2">{x.question}</div>
            {k < i && <div className="mt-1 font-bold">Score {x.score}/10</div>}
          </div>
        ))}
        <div className="rounded-xl bg-ink-900 p-3 text-xs text-ink-100">
          <div className="font-semibold text-aqua-300">Adaptive AI engine</div>
          Follow-ups fire when your answer lacks accuracy or detail.
        </div>
      </div>
    </div>
  );
}

function Review({ interview, onExit }) {
  const { turns, score, mode, mock, role } = interview;
  return (
    <div className="space-y-4">
      <div className="card text-center">
        <div className="label">
          Interview complete · {mode} round · {role}
        </div>
        <div className="text-5xl font-extrabold text-ink-900">{(score / 10).toFixed(1)}/10</div>
        <p className="mt-2 text-sm text-slate-500">{mock ? "Graded with sample feedback, so it doesn't count towards your scores." : "Saved to your interview history."}</p>
        <button className="btn-primary mt-4" onClick={onExit}>
          Back to interviews
        </button>
      </div>
      {turns.map((t, k) => (
        <div key={k} className="card space-y-3">
          <div className="flex items-start justify-between gap-4">
            <h3 className="font-semibold text-ink-900">
              {t.primary ? `Q${turns.slice(0, k + 1).filter((x) => x.primary).length}.` : "Follow-up:"} {t.question}
            </h3>
            <span className="chip shrink-0 bg-ink-50 text-ink-700">{t.score}/10</span>
          </div>
          <p className="rounded-lg bg-white/50 p-3 text-sm text-slate-600 italic">{t.answer || "No answer"}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <List title="Strengths" items={t.feedback?.strengths} tone="text-emerald-700!" />
            <List title="Improve" items={t.feedback?.improvements} tone="text-amber-700!" />
          </div>
          {t.feedback?.modelAnswer && (
            <div className="rounded-lg border border-ink-100 bg-ink-50/50 p-3 text-sm">
              <b className="text-ink-900">Model answer: </b>
              {t.feedback.modelAnswer}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

function History({ items, onOpen, onRemove }) {
  if (!items) return <div className="card h-24 animate-pulse" role="status" aria-label="Loading your interviews" />;
  return (
    <section className="card space-y-3" aria-labelledby="interview-history">
      <h2 id="interview-history" className="font-bold text-ink-900">
        Your interviews
      </h2>
      {items.length === 0 && <p className="text-sm text-slate-500">Every interview you take is saved here with your answers and the feedback you got.</p>}
      <ul className="divide-y divide-ink-950/5">
        {items.map((x) => (
          <li key={x.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
            <div className="min-w-0 flex-1">
              <div className="font-semibold text-ink-900">
                {x.mode} round · {x.role}
              </div>
              <div className="text-xs text-slate-500">
                {new Date(x.createdAt).toLocaleDateString("en", { day: "numeric", month: "short", year: "numeric" })} · {x.difficulty} · {x.answered} of {x.total} answered
              </div>
            </div>
            {x.finishedAt && <span className="chip bg-ink-50 text-ink-700">{x.mock ? "Practice" : `${x.score}%`}</span>}
            <button className={x.finishedAt ? "btn-ghost text-xs" : "btn-primary text-xs"} onClick={() => onOpen(x.id)}>
              {x.finishedAt ? "Review" : "Continue"}
            </button>
            <button className="p-2 text-slate-500 hover:text-red-700" aria-label={`Delete ${x.mode} interview`} onClick={() => window.confirm("Delete this interview and its feedback?") && onRemove(x.id)}>
              <Trash2 className="size-4" />
            </button>
          </li>
        ))}
      </ul>
    </section>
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
