import { useId } from "react";

// Editorial visual language shared by the landing page, sign-in and dashboard banner:
// small caps labels, a hairline rule, and a topographic map with a route to a destination.

/** Small, widely tracked caps label (e.g. "A CALMER TOMORROW") */
export function Caps({ children, className = "" }) {
  return <span className={`block text-[13px] font-semibold ${className}`}>{children}</span>;
}

/** Thin horizontal accent rule */
export function Rule({ className = "" }) {
  return <span aria-hidden className={`block h-px w-10 bg-current opacity-60 ${className}`} />;
}

// ───────────── Topographic map ─────────────
// Contour lines (a "map" of hills) with a glowing route to a destination pin:
// the visual idea behind Pathfinder. Deterministic, so it renders identically everywhere.

// Closed smooth curve through points (Catmull-Rom → cubic Béziers)
function closedCurve(pts) {
  const n = pts.length;
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d + "Z";
}

// One hill: nested organic rings around (cx, cy). Shapes scale together so rings never cross.
function hill(cx, cy, rings, step, seed) {
  return Array.from({ length: rings }, (_, k) => {
    const r = 26 + k * step;
    const pts = Array.from({ length: 40 }, (_, j) => {
      const t = (j / 40) * Math.PI * 2;
      const wobble = 1 + 0.11 * Math.sin(3 * t + seed) + 0.07 * Math.sin(5 * t + seed * 1.7 + k * 0.08) + 0.05 * Math.sin(2 * t - seed);
      return [cx + k * 2.2 + Math.cos(t) * r * wobble * 1.12, cy - k * 1.6 + Math.sin(t) * r * wobble * 0.86];
    });
    return { d: closedCurve(pts), index: k % 4 === 3 };
  });
}

const HILLS = [...hill(470, 300, 12, 30, 0.6), ...hill(160, 610, 7, 26, 2.4)];
// Route from the bottom-left valley up to the summit
const ROUTE = "M40,760 C120,700 120,640 190,600 S330,560 330,470 S420,390 400,330 S455,285 478,296";
const WAYPOINTS = [
  [190, 600],
  [330, 470],
  [400, 330],
];

export function Topo({ className = "", tone = "light", animate = true, glow = true }) {
  const id = useId().replace(/:/g, "");
  const line = tone === "light" ? "var(--color-ink-950)" : "var(--color-white)";
  return (
    <svg aria-hidden viewBox="0 0 800 800" className={className} preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id={`${id}-glow`} cx="58%" cy="38%" r="45%">
          <stop offset="0" stopColor="var(--color-aqua-300)" stopOpacity={tone === "light" ? 0.38 : 0.5} />
          <stop offset=".55" stopColor="var(--color-ink-400)" stopOpacity={tone === "light" ? 0.16 : 0.35} />
          <stop offset="1" stopColor="var(--color-ink-400)" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-blur`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>

      {glow && <rect width="800" height="800" fill={`url(#${id}-glow)`} />}

      {/* Contour lines; every fourth is an emphasised "index" contour, like real maps */}
      <g fill="none" stroke={line}>
        {HILLS.map((h, i) => (
          <path key={i} d={h.d} strokeWidth={h.index ? 1.6 : 1} strokeOpacity={h.index ? (tone === "light" ? 0.26 : 0.3) : tone === "light" ? 0.13 : 0.14} />
        ))}
      </g>

      {/* The route: soft glow + crisp line, drawn in */}
      <g style={{ "--journey-to": 0 }}>
        {glow && <path d={ROUTE} fill="none" stroke="var(--color-aqua-300)" strokeWidth="12" strokeOpacity=".5" strokeLinecap="round" filter={`url(#${id}-blur)`} pathLength="1" className={animate ? "journey-draw" : undefined} />}
        <path d={ROUTE} fill="none" stroke="var(--color-aqua-500)" strokeWidth="4" strokeLinecap="round" strokeDasharray={animate ? undefined : "1 0"} pathLength="1" className={animate ? "journey-draw" : undefined} />
      </g>
      {WAYPOINTS.map(([x, y]) => (
        <circle key={x} cx={x} cy={y} r="7" fill={tone === "light" ? "var(--color-white)" : "var(--color-ink-950)"} stroke="var(--color-aqua-500)" strokeWidth="3" />
      ))}
      <circle cx="40" cy="760" r="9" fill="var(--color-aqua-500)" />

      {/* Destination pin on the summit */}
      <g transform="translate(478 296)">
        {glow && <circle r="34" fill="var(--color-aqua-300)" opacity=".22" />}
        <circle r="18" fill="var(--color-aqua-300)" opacity={glow ? 0.35 : 0.25} />
        <path d="M0,-2 C-14,-18 -20,-30 -20,-40 A20,20 0 1 1 20,-40 C20,-30 14,-18 0,-2Z" fill={tone === "light" ? "var(--color-ink-950)" : "var(--color-white)"} />
        <circle cy="-40" r="7.5" fill="var(--color-aqua-300)" />
      </g>
    </svg>
  );
}
