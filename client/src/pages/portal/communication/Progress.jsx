import { useState } from "react";
import { BarChart3, Table2 } from "lucide-react";
import { ProgressBar } from "../../../components/ui.jsx";

const METRICS = [
  ["overall", "Overall score"],
  ["fluency", "Fluency"],
  ["confidence", "Confidence"],
  ["vocabulary", "Vocabulary"],
  ["clarity", "Clarity"],
  ["wpm", "Pace (WPM)"],
];

const valueOf = (s, key) => (key === "overall" ? s.score : key === "wpm" ? s.detail?.wpm : s.detail?.scores?.[key]);
const fmtDay = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

export default function Progress({ data }) {
  const [metric, setMetric] = useState("overall");
  const [table, setTable] = useState(false);
  const { speech, gd, vocab } = data;

  if (!speech.length && !gd.length && !vocab.length)
    return (
      <div className="card py-16 text-center text-sm text-slate-500">
        No sessions yet. Do a 2-minute speech, a GD or today's vocabulary quiz and your progress will show up here.
      </div>
    );

  const last = speech.slice(-7);
  const points = last.map((s, i) => ({ x: i, label: `Session ${speech.length - last.length + i + 1}`, date: s.at, value: valueOf(s, metric) })).filter((p) => typeof p.value === "number");
  const latest = points.at(-1);
  const recent5 = speech.slice(-5);
  const avgOf = (key) => {
    const vals = recent5.map((s) => valueOf(s, key)).filter((v) => typeof v === "number");
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
  };
  const best = speech.length ? Math.max(...speech.map((s) => s.score)) : null;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Speech sessions", speech.length],
          ["Group discussions", gd.length],
          ["Vocab quizzes", vocab.length],
          ["Best speech score", best ?? "–"],
        ].map(([l, v]) => (
          <div key={l} className="card">
            <div className="text-[11px] font-semibold text-slate-500 uppercase">{l}</div>
            <div className="mt-1 text-3xl font-extrabold text-aubergine-900">{v}</div>
          </div>
        ))}
      </div>

      {speech.length > 0 && (
        <div className="card space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 font-bold text-aubergine-900">
                <BarChart3 className="size-5 text-aubergine-600" /> Speaking trend (last {last.length} sessions)
              </h3>
              <p className="text-xs text-slate-500">
                {METRICS.find((m) => m[0] === metric)[1]}
                {latest && (
                  <>
                    {" "}
                    · latest <b className="text-aubergine-900">{latest.value}</b>
                  </>
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select className="input w-auto py-2" value={metric} onChange={(e) => setMetric(e.target.value)} aria-label="Metric">
                {METRICS.map(([k, l]) => (
                  <option key={k} value={k}>
                    {l}
                  </option>
                ))}
              </select>
              <button className="btn-ghost py-2" onClick={() => setTable((t) => !t)}>
                {table ? <BarChart3 className="size-4" /> : <Table2 className="size-4" />} {table ? "Chart" : "Table"}
              </button>
            </div>
          </div>
          {table ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-[11px] text-slate-500 uppercase">
                  <tr>
                    {["Session", "Date", "Topic", "Overall", "Fluency", "Confidence", "Vocab", "Clarity", "WPM"].map((h) => (
                      <th key={h} className="px-2 py-2 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {[...speech].reverse().map((s, i) => (
                    <tr key={s.id}>
                      <td className="px-2 py-2">{speech.length - i}</td>
                      <td className="px-2 py-2 whitespace-nowrap">{fmtDay(s.at)}</td>
                      <td className="max-w-56 truncate px-2 py-2" title={s.title}>
                        {s.title}
                      </td>
                      <td className="px-2 py-2 font-semibold">{s.score}</td>
                      {["fluency", "confidence", "vocabulary", "clarity", "wpm"].map((k) => (
                        <td key={k} className="px-2 py-2">
                          {valueOf(s, k) ?? "–"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : points.length ? (
            <LineChart points={points} max={metric === "wpm" ? Math.max(200, ...points.map((p) => p.value + 20)) : 100} unit={metric === "wpm" ? " WPM" : ""} />
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">No timed sessions yet, so pace is only measured when you use the 2-minute timer.</p>
          )}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {recent5.length > 0 && (
          <div className="card space-y-3">
            <h3 className="font-bold text-aubergine-900">Average skill scores (last {recent5.length} speeches)</h3>
            {METRICS.slice(1, 5).map(([k, l]) => {
              const v = avgOf(k);
              return (
                <div key={k}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-slate-600">{l}</span>
                    <span className="font-semibold text-aubergine-900">{v ?? "–"}</span>
                  </div>
                  <ProgressBar value={v || 0} />
                </div>
              );
            })}
            {avgOf("wpm") !== null && (
              <p className="text-xs text-slate-500">
                Average pace: <b className="text-aubergine-900">{avgOf("wpm")} WPM</b> (target 120-160)
              </p>
            )}
          </div>
        )}
        <div className="card">
          <h3 className="mb-3 font-bold text-aubergine-900">Saved GD sessions</h3>
          {gd.length ? (
            <ul className="divide-y divide-slate-100">
              {[...gd].reverse().map((g) => (
                <li key={g.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0">
                    <div className="truncate text-aubergine-900">{g.title}</div>
                    <div className="text-xs text-slate-500">
                      {fmtDay(g.at)} · {g.detail?.turns ?? 0} contributions
                    </div>
                  </div>
                  <span className="chip shrink-0 bg-aubergine-50 text-aubergine-700">{g.score}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No group discussions yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// Single-series line chart: 2px line, 8px markers, recessive grid, crosshair + tooltip on hover
function LineChart({ points, max, unit }) {
  const [hover, setHover] = useState(null);
  const W = 640, H = 240, L = 36, R = 16, T = 12, B = 28;
  const iw = W - L - R, ih = H - T - B;
  const x = (i) => L + (points.length === 1 ? iw / 2 : (i / (points.length - 1)) * iw);
  const y = (v) => T + ih - (v / max) * ih;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(f * max));
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i)},${y(p.value)}`).join(" ");

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    points.forEach((_, i) => Math.abs(x(i) - px) < Math.abs(x(best) - px) && (best = i));
    setHover(best);
  };
  const hp = hover !== null ? points[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" onMouseMove={onMove} onMouseLeave={() => setHover(null)} role="img" aria-label="Speaking score trend">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="stroke-slate-200" strokeWidth="1" />
            <text x={L - 8} y={y(t) + 4} textAnchor="end" className="fill-slate-400 text-[11px]">
              {t}
            </text>
          </g>
        ))}
        {points.map((p, i) => (
          <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="fill-slate-400 text-[11px]">
            {p.label.replace("Session ", "S")}
          </text>
        ))}
        {hp && <line x1={x(hover)} x2={x(hover)} y1={T} y2={T + ih} className="stroke-slate-300" strokeWidth="1" strokeDasharray="3 3" />}
        <path d={path} fill="none" className="stroke-aubergine-600" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {points.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.value)} r={hover === i ? 6 : 4} className="fill-aubergine-600 stroke-white" strokeWidth="2" />
        ))}
        <rect x={L} y={T} width={iw} height={ih} fill="transparent" />
      </svg>
      {hp && (
        <div
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-full rounded-lg bg-aubergine-950 px-3 py-2 text-xs whitespace-nowrap text-white shadow-lg"
          style={{ left: `${(x(hover) / W) * 100}%`, top: `${(y(hp.value) / H) * 100}%`, marginTop: -10 }}
        >
          <div className="font-semibold">
            {hp.value}
            {unit}
          </div>
          <div className="text-aubergine-200">
            {hp.label} · {fmtDay(hp.date)}
          </div>
        </div>
      )}
    </div>
  );
}
