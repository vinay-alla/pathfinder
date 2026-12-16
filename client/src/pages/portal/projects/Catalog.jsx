import { useEffect, useMemo, useState } from "react";
import { Clock, Play, Search } from "lucide-react";
import { api } from "../../../lib/api.js";
import { DIFF_CHIP } from "../../../lib/constants.js";
import { ErrorNote } from "../../../components/ui.jsx";
import Spinner from "../../../components/Spinner.jsx";

/** Ready-made projects students can start in one click. */
export default function Catalog({ onStart, existingTitles }) {
  const [items, setItems] = useState(null);
  const [f, setF] = useState({ q: "", domain: "All", difficulty: "All", stack: "All" });
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState(null);

  useEffect(() => {
    api("/projects/catalog")
      .then((d) => setItems(d.projects))
      .catch((e) => setError(e.message));
  }, []);

  const opts = useMemo(() => {
    const all = items || [];
    return { domain: [...new Set(all.map((p) => p.domain))], stack: [...new Set(all.map((p) => p.stack))], difficulty: ["Beginner", "Intermediate", "Advanced"] };
  }, [items]);

  if (!items) return error ? <ErrorNote error={error} /> : <div className="grid h-40 place-items-center"><Spinner /></div>;

  const q = f.q.toLowerCase();
  const shown = items.filter(
    (p) =>
      ["domain", "difficulty", "stack"].every((k) => f[k] === "All" || p[k] === f[k]) &&
      (!q || [p.title, p.summary, ...p.techTags, ...p.skills].join(" ").toLowerCase().includes(q))
  );

  const start = async (p) => {
    setBusy(p.title);
    setError("");
    try {
      await onStart(p);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="card space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="relative min-w-48 flex-1">
          <span className="sr-only">Search projects</span>
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search by title, tech or skill" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        </label>
        {["domain", "stack", "difficulty"].map((k) => (
          <select key={k} aria-label={k} className="input w-auto" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })}>
            <option value="All">All {k === "stack" ? "stacks" : k === "domain" ? "domains" : "levels"}</option>
            {opts[k].map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ))}
      </div>
      <p className="text-xs text-slate-500">
        {shown.length} of {items.length} projects
      </p>
      <ErrorNote error={error} />
      <div className="grid gap-4 md:grid-cols-2">
        {shown.map((p) => {
          const added = existingTitles.has(p.title);
          return (
            <div key={p.title} className="flex flex-col rounded-xl border border-ink-950/10 p-4">
              <div className="flex flex-wrap gap-1.5">
                <span className={`chip ${DIFF_CHIP[p.difficulty]}`}>{p.difficulty}</span>
                <span className="chip bg-ink-50 text-ink-700">{p.domain}</span>
                <span className="chip ml-auto gap-1 bg-slate-100 text-slate-600">
                  <Clock className="size-3" /> ~{p.estimatedHours}h
                </span>
              </div>
              <div className="mt-2 font-bold text-ink-900">{p.title}</div>
              <div className="text-xs font-semibold text-slate-500">{p.stack}</div>
              <p className="mt-1 text-sm text-slate-600">{p.summary}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {p.techTags.map((t) => (
                  <span key={t} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600">
                    {t}
                  </span>
                ))}
              </div>
              {expanded === p.title && (
                <ol className="mt-3 list-decimal space-y-1 pl-5 text-xs text-slate-600">
                  {p.milestones.map((m) => (
                    <li key={m.title}>
                      <b>{m.title.replace(/^M\d+ - /, "")}:</b> {m.detail}
                    </li>
                  ))}
                </ol>
              )}
              <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                <button className="text-xs font-semibold text-brand-600" onClick={() => setExpanded(expanded === p.title ? null : p.title)}>
                  {expanded === p.title ? "Hide milestones" : `See ${p.milestones.length} milestones`}
                </button>
                <button className="btn-accent text-xs" disabled={added || busy === p.title} onClick={() => start(p)}>
                  <Play className="size-3.5" /> {added ? "In your library" : busy === p.title ? "Adding..." : "Start project"}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
