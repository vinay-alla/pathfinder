import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, ChevronRight, History, LineChart } from "lucide-react";
import { api } from "../../lib/api.js";
import { ErrorNote, MockNote, PageHeader } from "../../components/ui.jsx";
import { Loading } from "../../components/progress.jsx";
import Modal from "../../components/Modal.jsx";

// Each line on the chart; colours are distinguishable for the common kinds of colour blindness
const TRACKS = [
  { id: "coding", label: "Coding", color: "#2563eb" },
  { id: "quizzes", label: "Quizzes", color: "#d97706" },
  { id: "interviews", label: "Interviews", color: "#059669" },
  { id: "speaking", label: "Speaking", color: "#db2777" },
  { id: "resume", label: "Resume", color: "#7c3aed" },
];
const KIND_LABEL = { coding: "Coding", mcq: "Quiz", interview: "Interview", skillgap: "Skill gap", roadmap: "Roadmap", resume: "Resume", speech: "Speech", gd: "Group discussion", vocab: "Vocabulary", project: "Project", lesson: "Lesson", dsa: "DSA" };
const short = (day) => new Date(day + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export default function Progress() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api("/progress").then(setData).catch((e) => setError(e.message));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader tag="Progress" title="Your progress" subtitle="How your scores have moved week by week, and everything you've done, with the feedback you got." />
      <ErrorNote error={error} />
      {!data ? (
        !error && <Loading />
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-3">
            <WeeklyChart weeks={data.weeks} />
            <Employability points={data.employability} />
          </div>
          <ActiveDays days={data.activeDays} weeks={data.weeks} />
          <HistoryList total={data.total} />
        </>
      )}
    </div>
  );
}

function WeeklyChart({ weeks }) {
  const [shown, setShown] = useState(() => new Set(TRACKS.map((t) => t.id)));
  const anything = weeks.some((w) => TRACKS.some((t) => w[t.id] !== null));
  const W = 560,
    H = 240,
    pad = { l: 32, r: 12, t: 12, b: 28 };
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / (weeks.length - 1);
  const y = (v) => pad.t + ((100 - v) * (H - pad.t - pad.b)) / 100;

  return (
    <section className="card lg:col-span-2" aria-labelledby="weekly-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 id="weekly-title" className="flex items-center gap-2 font-bold text-ink-900">
          <LineChart className="size-5 text-ink-600" /> Average score per week
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {TRACKS.map((t) => (
            <button
              key={t.id}
              aria-pressed={shown.has(t.id)}
              onClick={() => setShown((s) => new Set(s.has(t.id) ? [...s].filter((x) => x !== t.id) : [...s, t.id]))}
              className={`chip gap-1.5 border py-1 ${shown.has(t.id) ? "border-slate-300 bg-white text-slate-700" : "border-transparent bg-slate-100 text-slate-400"}`}
            >
              <span className="size-2 rounded-full" style={{ background: shown.has(t.id) ? t.color : "#cbd5e1" }} /> {t.label}
            </button>
          ))}
        </div>
      </div>
      {!anything ? (
        <p className="grid h-48 place-items-center text-center text-sm text-slate-500">
          Your weekly scores will appear here once you finish a quiz, coding problem, interview or speech.
        </p>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Weekly average scores for the last 12 weeks">
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v}>
              <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} className="stroke-slate-200" strokeDasharray={v ? "3 4" : undefined} />
              <text x={pad.l - 6} y={y(v) + 4} textAnchor="end" className="fill-slate-400 text-[11px]">
                {v}
              </text>
            </g>
          ))}
          {weeks.map((w, i) =>
            i % 2 === weeks.length % 2 ? null : (
              <text key={w.start} x={x(i)} y={H - 8} textAnchor="middle" className="fill-slate-400 text-[11px]">
                {short(w.start)}
              </text>
            )
          )}
          {TRACKS.filter((t) => shown.has(t.id)).map((t) => {
            // Weeks without a score leave a gap in the line
            const segs = [];
            weeks.forEach((w, i) => {
              if (w[t.id] === null) return;
              const prev = i > 0 && weeks[i - 1][t.id] !== null;
              segs.push(`${prev ? "L" : "M"}${x(i)},${y(w[t.id])}`);
            });
            return (
              <g key={t.id}>
                <path d={segs.join(" ")} fill="none" stroke={t.color} strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
                {weeks.map((w, i) =>
                  w[t.id] === null ? null : (
                    <circle key={i} cx={x(i)} cy={y(w[t.id])} r="4.5" fill={t.color} className="stroke-white" strokeWidth="1.5">
                      <title>{`${t.label}, week of ${short(w.start)}: ${w[t.id]}`}</title>
                    </circle>
                  )
                )}
              </g>
            );
          })}
        </svg>
      )}
    </section>
  );
}

function Employability({ points }) {
  const last = points.at(-1);
  const first = points.find((p) => p.day >= (points.at(-1)?.day ? addDays(points.at(-1).day, -30) : "")) || points[0];
  const change = last && first ? last.score - first.score : 0;
  const recent = points.slice(-60);
  const W = 260,
    H = 90;
  const max = Math.max(100, ...recent.map((p) => p.score));
  const path = recent.map((p, i) => `${i ? "L" : "M"}${recent.length === 1 ? W / 2 : (i * W) / (recent.length - 1)},${H - (p.score / max) * (H - 6) - 3}`).join(" ");
  return (
    <section className="card flex flex-col" aria-labelledby="emp-title">
      <h2 id="emp-title" className="flex items-center gap-2 font-bold text-ink-900">
        <Activity className="size-5 text-ink-600" /> Employability index
      </h2>
      {!last ? (
        <p className="mt-6 text-sm text-slate-500">We record your index once a day when you open Home. Check back tomorrow.</p>
      ) : (
        <>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-4xl font-extrabold text-ink-900">{last.score}</span>
            {points.length > 1 && (
              <span className={`text-sm font-semibold ${change > 0 ? "text-emerald-700" : change < 0 ? "text-red-700" : "text-slate-500"}`}>
                {change > 0 ? "+" : ""}
                {change} in 30 days
              </span>
            )}
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="mt-auto w-full pt-4" role="img" aria-label={`Employability index over the last ${recent.length} recorded days`}>
            <path d={path} fill="none" className="stroke-aqua-500" strokeWidth="2.5" strokeLinejoin="round" />
            {recent.length === 1 && <circle cx={W / 2} cy={H - (last.score / max) * (H - 6) - 3} r="4" className="fill-aqua-500" />}
          </svg>
          <p className="mt-2 text-xs text-slate-500">
            Since {short(recent[0].day)}, {points.length} day{points.length === 1 ? "" : "s"} recorded
          </p>
        </>
      )}
    </section>
  );
}

function addDays(day, n) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function ActiveDays({ days, weeks }) {
  const set = new Set(days);
  const start = weeks[0].start;
  const today = new Date().toLocaleDateString("en-CA");
  const count = weeks.reduce((n, w) => n + Array.from({ length: 7 }, (_, i) => addDays(w.start, i)).filter((d) => set.has(d)).length, 0);
  return (
    <section className="card" aria-labelledby="days-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="days-title" className="font-bold text-ink-900">
          Days you practised
        </h2>
        <span className="text-sm text-slate-500">
          {count} of the last {weeks.length * 7} days
        </span>
      </div>
      <div className="flex gap-1 overflow-x-auto pb-1" role="img" aria-label={`Practised on ${count} days since ${short(start)}`}>
        {weeks.map((w) => (
          <div key={w.start} className="grid gap-1">
            {Array.from({ length: 7 }, (_, i) => {
              const d = addDays(w.start, i);
              return <span key={d} title={short(d)} className={`size-4 rounded-[4px] ${d > today ? "bg-transparent" : set.has(d) ? "bg-emerald-500" : "bg-slate-100"}`} />;
            })}
          </div>
        ))}
      </div>
    </section>
  );
}

function HistoryList({ total }) {
  const [track, setTrack] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);

  useEffect(() => {
    let alive = true;
    api(`/progress/history?${new URLSearchParams({ track, page })}`)
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [track, page]);

  return (
    <section className="card space-y-4" aria-labelledby="history-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="history-title" className="flex items-center gap-2 font-bold text-ink-900">
          <History className="size-5 text-ink-600" /> History <span className="text-sm font-normal text-slate-500">({total})</span>
        </h2>
        <div className="flex flex-wrap gap-1" role="tablist" aria-label="Filter history">
          {[{ id: "", label: "All" }, ...TRACKS].map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={track === t.id}
              className={`pill-tab py-1.5 text-xs ${track === t.id ? "pill-tab-active" : ""}`}
              onClick={() => {
                setTrack(t.id);
                setPage(1);
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
      <ErrorNote error={error} />
      {!data ? (
        !error && <Loading />
      ) : data.items.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">
          Nothing here yet. <Link to="/app/practice" className="font-semibold text-ink-600 hover:underline">Start practising</Link>
        </p>
      ) : (
        <>
          <ul className="divide-y divide-slate-100">
            {data.items.map((a) => {
              const body = (
                <>
                  <span className="chip w-28 shrink-0 justify-center bg-slate-100 text-slate-600">{KIND_LABEL[a.kind] || a.kind}</span>
                  <span className="min-w-0 flex-1 truncate">{a.title}</span>
                  {a.sample && <span className="chip bg-amber-50 text-amber-700">Sample</span>}
                  {a.score !== null && <span className="w-10 text-right font-semibold text-ink-900">{a.score}</span>}
                  <span className="hidden w-20 text-right text-xs text-slate-500 sm:block">{a.at ? new Date(a.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : ""}</span>
                  {(a.attempt || a.interview) && <ChevronRight className="size-4 text-slate-400" />}
                </>
              );
              const cls = "flex w-full items-center gap-3 py-2.5 text-left text-sm";
              return (
                <li key={a.id}>
                  {a.interview ? (
                    <Link to={`/app/interview?id=${a.interview}`} className={`${cls} hover:bg-slate-50`}>
                      {body}
                    </Link>
                  ) : a.attempt ? (
                    <button className={`${cls} hover:bg-slate-50`} onClick={() => setOpen(a.attempt)}>
                      {body}
                    </button>
                  ) : (
                    <div className={cls}>{body}</div>
                  )}
                </li>
              );
            })}
          </ul>
          {data.pages > 1 && (
            <div className="flex items-center justify-center gap-3 text-sm">
              <button className="btn-ghost py-1.5" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Newer
              </button>
              <span className="text-slate-500">
                Page {data.page} of {data.pages}
              </span>
              <button className="btn-ghost py-1.5" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>
                Older
              </button>
            </div>
          )}
        </>
      )}
      {open && <AttemptModal id={open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function AttemptModal({ id, onClose }) {
  const [a, setA] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    api(`/progress/attempts/${id}`).then(setA).catch((e) => setError(e.message));
  }, [id]);
  const d = a?.data || {};
  const list = (title, items) =>
    items?.length > 0 && (
      <div>
        <h4 className="label">{title}</h4>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
          {items.map((x, i) => (
            <li key={i}>{typeof x === "string" ? x : x.text || x.tip || JSON.stringify(x)}</li>
          ))}
        </ul>
      </div>
    );

  return (
    <Modal label="Session details" onClose={onClose} className="glass-strong w-full max-w-2xl rounded-3xl">
      <div className="max-h-[80vh] space-y-4 overflow-y-auto p-6">
        {!a ? (
          error ? <ErrorNote error={error} /> : <Loading />
        ) : (
          <>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-ink-900">{a.title}</h3>
                <p className="text-xs text-slate-500">{new Date(a.at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
              </div>
              {a.score !== null && <span className="text-2xl font-extrabold text-ink-900">{a.score}</span>}
            </div>
            <MockNote show={a.mock} />
            {a.kind === "coding" && (
              <>
                {d.statement && <p className="text-sm text-slate-600">{d.statement}</p>}
                <pre className="theme-fixed max-h-64 overflow-auto rounded-xl bg-navy-950 p-4 text-xs text-ink-50">{d.code}</pre>
                {(d.timeComplexity || d.spaceComplexity) && (
                  <p className="text-sm text-slate-600">
                    Time {d.timeComplexity || "?"} · Space {d.spaceComplexity || "?"}
                  </p>
                )}
                {d.feedback && <p className="text-sm text-slate-700">{d.feedback}</p>}
                {list("What to improve", d.improvements)}
              </>
            )}
            {a.kind === "speech" && (
              <>
                {d.transcript && (
                  <div>
                    <h4 className="label">What you said</h4>
                    <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-700">{d.transcript}</p>
                  </div>
                )}
                {d.wpm > 0 && (
                  <p className="text-sm text-slate-600">
                    {d.words} words · {d.wpm} words a minute · {d.fillerCount || 0} filler words
                  </p>
                )}
                {list("Strengths", d.strengths)}
                {list("What to improve", d.weaknesses)}
                {list("Try next time", d.suggestions)}
              </>
            )}
            {a.kind === "gd" && (
              <>
                {d.bestPoint && (
                  <p className="text-sm text-slate-700">
                    <b>Your best point:</b> {d.bestPoint}
                  </p>
                )}
                {list("Strengths", d.strengths)}
                {list("What to improve", d.improvements)}
                {d.messages?.length > 0 && (
                  <div>
                    <h4 className="label">The discussion</h4>
                    <ul className="space-y-1.5 text-sm">
                      {d.messages.map((m, i) => (
                        <li key={i} className={m.role === "user" ? "text-ink-900" : "text-slate-600"}>
                          <b>{m.role === "user" ? "You" : m.name || "Panel"}:</b> {m.text}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            )}
          </>
        )}
        <button className="btn-ghost w-full" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
