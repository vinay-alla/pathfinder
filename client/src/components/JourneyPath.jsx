import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";

// Winding route points in a 1000×260 canvas: alternate high/low so the path meanders
const W = 1000;
const H = 260;
const YS = [175, 80, 160, 70, 170, 85, 150, 75];
const point = (i, n) => [60 + (i * (W - 120)) / (n - 1), YS[i % YS.length]];

// Smooth curve through the points (Catmull-Rom converted to cubic Béziers)
function smoothPath(pts) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1] || pts[i], pts[i], pts[i + 1], pts[i + 2] || pts[i + 1]];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}

function statusText(s, i, current) {
  if (s.done) return "done";
  if (i === current) return s.progress > 0 ? `in progress, ${Math.round(s.progress * 100)}%` : "next step";
  return "upcoming";
}

function Node({ s, i, current, interactive, size = "size-11" }) {
  const isCurrent = i === current && !s.done;
  const look = s.done
    ? "bg-aqua-400 text-onblaze"
    : isCurrent
      ? "bg-ink-900 text-white ring-4 ring-aqua-400/35"
      : "border border-cloud-300 bg-white text-slate-500";
  const body = (
    <span className={`relative grid ${size} place-items-center rounded-full text-sm font-bold transition-transform group-hover:scale-105 ${look}`}>
      {s.done ? <Check className="size-5" strokeWidth={3} /> : i + 1}
    </span>
  );
  return interactive ? (
    <Link to={s.to} className="group rounded-full" aria-label={`Step ${i + 1}: ${s.title}, ${statusText(s, i, current)}`}>
      {body}
    </Link>
  ) : (
    <span className="group" aria-hidden>
      {body}
    </span>
  );
}

/**
 * The Placement Journey map. `journey` comes from buildJourney() (or DEMO_JOURNEY).
 * `interactive` makes milestones links; `animateOnView` draws the path when scrolled into view.
 */
export default function JourneyPath({ journey, interactive = true, animateOnView = false }) {
  const { steps, current, fill } = journey;
  const pts = steps.map((_, i) => point(i, steps.length));
  const d = smoothPath(pts);
  const box = useRef(null);
  const [visible, setVisible] = useState(!animateOnView);

  useEffect(() => {
    if (!animateOnView || !box.current) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setVisible(true), io.disconnect()), { threshold: 0.35 });
    io.observe(box.current);
    return () => io.disconnect();
  }, [animateOnView]);

  return (
    <div ref={box}>
      {/* Screen readers get the journey as an ordered list */}
      <ol className="sr-only">
        {steps.map((s, i) => (
          <li key={s.key}>
            Step {i + 1}: {s.title}, {statusText(s, i, current)}
          </li>
        ))}
      </ol>

      {/* Desktop / tablet: winding route */}
      <div aria-hidden={!interactive} className="relative hidden md:block" style={{ aspectRatio: `${W} / ${H}` }}>
        <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          {/* The road ahead */}
          <path d={d} fill="none" stroke="var(--color-slate-300)" strokeWidth="2" strokeLinecap="round" strokeDasharray="1 10" />
          {/* Travelled so far, drawn in */}
          {visible && (
            <g style={{ "--journey-to": 1 - fill }}>
              <path className="journey-draw" d={d} pathLength="1" fill="none" stroke="var(--color-aqua-400)" strokeWidth="3" strokeLinecap="round" />
            </g>
          )}
        </svg>

        <ol className="absolute inset-0">
          {steps.map((s, i) => {
            const [x, y] = pts[i];
            const labelBelow = y < H / 2; // nodes high on the curve get labels underneath
            const isCurrent = i === current && !s.done;
            return (
              <li
                key={s.key}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
                style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
              >
                {!labelBelow && <Label s={s} isCurrent={isCurrent} className="mb-2" />}
                <Node s={s} i={i} current={current} interactive={interactive} />
                {labelBelow && <Label s={s} isCurrent={isCurrent} className="mt-2" />}
              </li>
            );
          })}
        </ol>
      </div>

      {/* Phones: vertical timeline */}
      <ol className="space-y-0 md:hidden" aria-hidden={!interactive}>
        {steps.map((s, i) => {
          const isCurrent = i === current && !s.done;
          return (
            <li key={s.key} className="relative flex gap-4 pb-5 last:pb-0">
              {i < steps.length - 1 && (
                <span
                  aria-hidden
                  className={`absolute top-10 bottom-0 left-[19px] w-[3px] rounded-full ${s.done ? "bg-aqua-400" : "bg-cloud-200"}`}
                />
              )}
              <Node s={s} i={i} current={current} interactive={interactive} size="size-10" />
              <div className="pt-1.5">
                <div className={`text-sm font-semibold ${s.done || isCurrent ? "text-ink-950" : "text-slate-500"}`}>{s.title}</div>
                {isCurrent && <div className="mt-0.5 text-xs text-slate-600">{s.hint}</div>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Label({ s, isCurrent, className }) {
  return (
    <div className={`flex w-28 flex-col items-center text-center ${className}`}>
      {isCurrent && <span className="chip mb-1 bg-ink-900 text-[9px] text-white">You are here</span>}
      <span
        className={`rounded-full bg-white px-2 py-0.5 text-xs leading-tight font-semibold ${s.done || isCurrent ? "text-ink-950" : "text-slate-500"}`}
      >
        {s.title}
      </span>
    </div>
  );
}
