import Spinner from "./Spinner.jsx";

export function PageHeader({ tag, title, subtitle, right }) {
  return (
    <div className="card mb-6 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-br from-white to-blue-50/60">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          {tag && <span className="chip bg-blue-100 text-brand-600 uppercase">{tag}</span>}
          <h1 className="text-2xl font-extrabold text-navy-900">{title}</h1>
        </div>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {right}
    </div>
  );
}

export function Select({ label, value, onChange, options }) {
  return (
    <label className="block">
      {label && <span className="label">{label}</span>}
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map((o) => {
          const [v, l] = Array.isArray(o) ? o : [o, o];
          return (
            <option key={v} value={v}>
              {l}
            </option>
          );
        })}
      </select>
    </label>
  );
}

export function LoadingButton({ loading, loadingText, children, className = "btn-primary", disabled, ...props }) {
  return (
    <button className={className} disabled={loading || disabled} {...props}>
      {loading ? (
        <>
          <Spinner className="size-4" /> {loadingText}
        </>
      ) : (
        children
      )}
    </button>
  );
}

export function ProgressBar({ value, color = "bg-brand-500" }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full ${color} transition-all`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Ring({ value, size = 120, label }) {
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth="10" className="fill-none stroke-slate-100" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth="10"
          strokeLinecap="round"
          className="fill-none stroke-brand-500 transition-all duration-700"
          strokeDasharray={c}
          strokeDashoffset={c - (c * Math.min(100, value)) / 100}
        />
      </svg>
      <div className="absolute text-center">
        <div className="text-2xl font-extrabold text-navy-900">{value}</div>
        {label && <div className="text-[10px] font-semibold text-slate-400 uppercase">{label}</div>}
      </div>
    </div>
  );
}

export function ErrorNote({ error }) {
  if (!error) return null;
  return <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>;
}

export function MockNote({ show }) {
  if (!show) return null;
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-800">
      These are sample AI results. Add <code className="font-mono">GEMINI_API_KEY</code> to <code className="font-mono">server/.env</code> for real, personalized output.
    </div>
  );
}
