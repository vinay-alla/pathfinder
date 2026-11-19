import { useId } from "react";

// Editorial visual language shared by the landing page, sign-in and dashboard banner:
// a glowing aubergine→marigold bloom, fluted-glass columns, and motion-blurred display type.

/** Small, widely tracked caps label (e.g. "A CALMER TOMORROW") */
export function Caps({ children, className = "" }) {
  return <span className={`block text-[10px] font-semibold tracking-[0.32em] uppercase ${className}`}>{children}</span>;
}

/** Thin horizontal accent rule */
export function Rule({ className = "" }) {
  return <span aria-hidden className={`block h-px w-10 bg-current opacity-60 ${className}`} />;
}

/**
 * Vertical "reeded glass" columns laid over artwork and type. Each column slightly
 * blurs what's behind it and adds a soft sheen, which slices the image like the reference.
 */
export function FlutedGlass({ columns = 10, className = "", tone = "light" }) {
  const edge = tone === "light" ? "border-aubergine-950/10" : "border-white/10";
  const sheen =
    tone === "light"
      ? "linear-gradient(90deg, rgba(255,255,255,.22) 0%, rgba(255,255,255,0) 18%, rgba(30,12,28,.045) 100%)"
      : "linear-gradient(90deg, rgba(255,255,255,.08) 0%, rgba(255,255,255,0) 25%, rgba(0,0,0,.12) 100%)";
  return (
    <div aria-hidden className={`pointer-events-none absolute inset-0 flex ${className}`}>
      {Array.from({ length: columns }, (_, i) => (
        <div key={i} className={`flex-1 border-l ${edge} backdrop-blur-[1.5px] first:border-l-0`} style={{ background: sheen }} />
      ))}
    </div>
  );
}

/** SVG filters for directional (horizontal) motion blur; render once per page that uses MotionType */
export function MotionFilters() {
  return (
    <svg aria-hidden width="0" height="0" className="absolute">
      <defs>
        <filter id="pf-motion" x="-25%" y="-10%" width="150%" height="120%">
          <feGaussianBlur stdDeviation="18 0" />
        </filter>
        <filter id="pf-glow" x="-30%" y="-40%" width="160%" height="180%">
          <feGaussianBlur stdDeviation="30 10" />
        </filter>
      </defs>
    </svg>
  );
}

/**
 * Heavy display type with a horizontal motion-blur smear and a marigold glow behind it.
 * `as` lets each line render as h1/span while keeping one accessible text node.
 */
export function MotionType({ children, className = "", as: Tag = "span", glow = true }) {
  return (
    <Tag className={`relative inline-block ${className}`}>
      {glow && (
        <span aria-hidden className="motion-glow absolute inset-0 text-marigold-500 select-none">
          {children}
        </span>
      )}
      <span aria-hidden className="motion-smear absolute inset-0 select-none">
        {children}
      </span>
      <span className="motion-core relative">{children}</span>
    </Tag>
  );
}

// One petal: a soft teardrop from the stem out to its tip
const petal = (len, width, bend = 0) =>
  `M0,0 C${width},${-len * 0.28} ${width * 0.75 + bend},${-len * 0.82} ${bend},${-len} C${-width * 0.55 + bend},${-len * 0.84} ${-width},${-len * 0.3} 0,0Z`;

// One cluster of petals around a point; `id` scopes the SVG gradient/filter references
function Petals({ id, list, x, y, scale = 1, sheen = true }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      {list.map(([r, len, w, b, g, dof], i) => (
        <g key={i} transform={`rotate(${r})`} filter={dof ? `url(#${id}-dof)` : undefined} opacity={dof ? 0.85 : 1}>
          <path d={petal(len, w, b)} fill={`url(#${id}-${g})`} />
          {/* translucent inner sheen so petals feel thin and lit from behind */}
          {sheen && <path d={petal(len * 0.82, w * 0.38, b * 0.9)} fill={`url(#${id}-sheen)`} opacity=".55" />}
        </g>
      ))}
    </g>
  );
}

/**
 * Decorative bloom: dark aubergine petals glowing marigold toward their tips,
 * with a blurred glow layer and film grain. Purely ornamental (aria-hidden).
 */
export function Bloom({ className = "", grain = true }) {
  const id = useId().replace(/:/g, "");
  const petals = [
    // [rotate, length, width, bend, gradient, out-of-focus]
    [-78, 240, 64, -26, "warm", true],
    [-44, 300, 84, 14, "dark", false],
    [-14, 280, 76, 22, "warm", false],
    [16, 300, 82, -16, "dark", false],
    [48, 250, 70, 20, "warm", false],
    [84, 200, 58, -14, "dark", true],
    [-28, 200, 52, -8, "warm", false],
  ];
  const bud = [
    [-56, 150, 46, 10, "dark", true],
    [-18, 180, 52, -12, "warm", false],
    [20, 160, 48, 12, "dark", false],
  ];


  return (
    <svg aria-hidden viewBox="0 0 640 760" className={className} preserveAspectRatio="xMidYMid meet">
      <defs>
        {/* Gradients run from the stem (y=0) to the tip (y=-300) in each petal's own space */}
        <linearGradient id={`${id}-dark`} x1="0" y1="0" x2="0" y2="-300" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#1e0c1c" />
          <stop offset=".45" stopColor="#3f1f3b" />
          <stop offset=".78" stopColor="#66365f" />
          <stop offset="1" stopColor="#eaa017" />
        </linearGradient>
        <linearGradient id={`${id}-warm`} x1="0" y1="0" x2="0" y2="-300" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#2d152b" />
          <stop offset=".35" stopColor="#c98410" />
          <stop offset=".7" stopColor="#f5b12a" />
          <stop offset="1" stopColor="#3f1f3b" />
        </linearGradient>
        <filter id={`${id}-glow`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="28" />
        </filter>
        <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="0" y2="-260" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fbc94f" stopOpacity="0" />
          <stop offset=".55" stopColor="#fddc8a" stopOpacity=".9" />
          <stop offset="1" stopColor="#fff8e8" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={`${id}-heart`}>
          <stop offset="0" stopColor="#fff8e8" />
          <stop offset=".35" stopColor="#fbc94f" />
          <stop offset="1" stopColor="#eaa017" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}-soft`}>
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
        <filter id={`${id}-dof`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id={`${id}-grain`}>
          <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.12  0 0 0 0 0.05  0 0 0 0 0.11  0 0 0 .55 0" />
        </filter>
        <mask id={`${id}-mask`}>
          <g fill="#fff">
            <Petals id={id} list={petals} x={400} y={330} sheen={false} />
            <Petals id={id} list={bud} x={170} y={640} scale={1.05} sheen={false} />
          </g>
        </mask>
      </defs>

      {/* Warm glow behind the flowers */}
      <g filter={`url(#${id}-glow)`} opacity=".75">
        <circle cx="420" cy="200" r="120" fill="#eaa017" />
        <circle cx="200" cy="560" r="90" fill="#f5b12a" />
        <circle cx="330" cy="330" r="110" fill="#66365f" opacity=".5" />
      </g>

      {/* Stems */}
      <g fill="none" stroke="#2d152b" strokeLinecap="round">
        <path d="M400,330 C350,450 260,560 180,760" strokeWidth="3.5" />
        <path d="M170,640 C175,690 182,725 190,760" strokeWidth="3" />
      </g>

      <g filter={`url(#${id}-soft)`}>
        <Petals id={id} list={petals} x={400} y={330} />
        <Petals id={id} list={bud} x={170} y={640} scale={1.05} />
      </g>
      {/* Glowing heart of each bloom */}
      <circle cx="400" cy="318" r="46" fill={`url(#${id}-heart)`} opacity=".8" />
      <circle cx="172" cy="628" r="30" fill={`url(#${id}-heart)`} opacity=".7" />

      {/* Film grain only on the petals */}
      {grain && <rect width="640" height="760" filter={`url(#${id}-grain)`} mask={`url(#${id}-mask)`} opacity=".55" />}
    </svg>
  );
}

/**
 * Soft coloured light fixed behind the whole app, so glass surfaces have something to
 * blur and refract. Purely decorative.
 */
export function AmbientBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="absolute -top-[18vh] -right-[12vw] size-[55vw] max-h-[720px] max-w-[720px] rounded-full bg-marigold-300/45 blur-3xl" />
      <div className="absolute top-[30vh] -left-[14vw] size-[48vw] max-h-[640px] max-w-[640px] rounded-full bg-aubergine-300/40 blur-3xl" />
      <div className="absolute -bottom-[20vh] right-[18vw] size-[46vw] max-h-[620px] max-w-[620px] rounded-full bg-aubergine-200/55 blur-3xl" />
      <div className="absolute bottom-[6vh] left-[22vw] size-[26vw] max-h-[360px] max-w-[360px] rounded-full bg-marigold-200/45 blur-3xl" />
      <Bloom grain={false} className="bloom-drift absolute -right-[6vw] -bottom-[12vh] h-[78vh] w-auto max-w-none opacity-[0.16] blur-[2px]" />
    </div>
  );
}
