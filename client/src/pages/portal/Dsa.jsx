import { useEffect, useMemo, useState } from "react";
import { Bookmark, CheckCircle2, ChevronDown, CircleDashed, Circle, ExternalLink, NotebookPen, Search, Shuffle } from "lucide-react";
import { api } from "../../lib/api.js";
import { ErrorNote, PageHeader, ProgressBar, Ring } from "../../components/ui.jsx";
import Spinner from "../../components/Spinner.jsx";

const NEXT = { todo: "attempted", attempted: "solved", solved: "todo" };
const STATUS_ICON = {
  todo: <Circle className="size-5 text-slate-300" />,
  attempted: <CircleDashed className="size-5 text-amber-500" />,
  solved: <CheckCircle2 className="size-5 text-emerald-500" />,
};
const DIFF = { Easy: "bg-emerald-50 text-emerald-700", Medium: "bg-amber-50 text-amber-700", Hard: "bg-red-50 text-red-600" };

/** Curated DSA sheet with per-problem status, bookmarks and notes, synced to the account. */
export default function Dsa() {
  const [data, setData] = useState(null);
  const [progress, setProgress] = useState({});
  const [f, setF] = useState({ q: "", difficulty: "All", status: "All", topic: "All", bookmarked: false });
  const [openTopic, setOpenTopic] = useState(null);
  const [notesFor, setNotesFor] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/dsa")
      .then((d) => {
        setData(d);
        setProgress(d.progress || {});
        setOpenTopic(d.topics[0]);
      })
      .catch((e) => setError(e.message));
  }, []);

  const st = (id) => progress[id]?.status || "todo";

  // Optimistic update; roll back if the server refuses
  const update = async (id, patch) => {
    const before = progress[id];
    setProgress((p) => ({ ...p, [id]: { status: "todo", bookmarked: false, notes: "", ...p[id], ...patch } }));
    try {
      await api(`/dsa/${id}`, { method: "PATCH", body: patch });
    } catch (e) {
      setProgress((p) => ({ ...p, [id]: before }));
      setError(e.message);
    }
  };

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = f.q.toLowerCase();
    return data.problems.filter(
      (p) =>
        (f.difficulty === "All" || p.difficulty === f.difficulty) &&
        (f.status === "All" || (progress[p.id]?.status || "todo") === f.status) &&
        (f.topic === "All" || p.topic === f.topic) &&
        (!f.bookmarked || progress[p.id]?.bookmarked) &&
        (!q || p.title.toLowerCase().includes(q))
    );
  }, [data, f, progress]);

  if (!data) return error ? <ErrorNote error={error} /> : <div className="grid h-64 place-items-center"><Spinner /></div>;

  const total = data.problems.length;
  const solved = data.problems.filter((p) => st(p.id) === "solved");
  const byDiff = ["Easy", "Medium", "Hard"].map((d) => [d, solved.filter((p) => p.difficulty === d).length, data.problems.filter((p) => p.difficulty === d).length]);
  const filtering = f.q || f.difficulty !== "All" || f.status !== "All" || f.topic !== "All" || f.bookmarked;
  const pickRandom = () => {
    const pool = filtered.filter((p) => st(p.id) !== "solved");
    if (!pool.length) return;
    const p = pool[Math.floor(Math.random() * pool.length)];
    setF({ ...f, q: p.title, topic: "All", status: "All" });
    window.open(p.url, "_blank", "noopener");
  };

  return (
    <div className="space-y-6">
      <PageHeader tag="DSA Practice" title="DSA Practice Sheet" subtitle={`${total} must-do interview problems grouped by pattern. Track status, bookmark and keep notes.`} />

      <div className="grid gap-4 lg:grid-cols-4">
        <div className="card flex flex-col items-center justify-center text-center">
          <Ring value={Math.round((solved.length / total) * 100)} size={120} label="%" />
          <div className="mt-2 font-semibold text-navy-900">
            {solved.length} / {total} solved
          </div>
        </div>
        <div className="card space-y-3 lg:col-span-3">
          <div className="grid gap-3 sm:grid-cols-3">
            {byDiff.map(([d, s, t]) => (
              <div key={d} className="rounded-xl bg-slate-50 p-3">
                <div className="flex justify-between text-sm">
                  <span className={`chip ${DIFF[d]}`}>{d}</span>
                  <span className="font-semibold text-navy-900">
                    {s} / {t}
                  </span>
                </div>
                <div className="mt-2">
                  <ProgressBar value={Math.round((s / t) * 100)} color={d === "Easy" ? "bg-emerald-500" : d === "Medium" ? "bg-amber-500" : "bg-red-500"} />
                </div>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-slate-600">
            <span className="chip bg-slate-100">{data.problems.filter((p) => st(p.id) === "attempted").length} attempted</span>
            <span className="chip bg-slate-100">{data.problems.filter((p) => progress[p.id]?.bookmarked).length} bookmarked</span>
            <span className="chip bg-slate-100">Tip: tap the circle to cycle To do → Attempted → Solved</span>
          </div>
        </div>
      </div>

      <div className="card flex flex-wrap items-end gap-3">
        <label className="relative min-w-48 flex-1">
          <span className="sr-only">Search problems</span>
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search problems" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        </label>
        <select aria-label="Topic" className="input w-auto" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}>
          <option value="All">All topics</option>
          {data.topics.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <select aria-label="Difficulty" className="input w-auto" value={f.difficulty} onChange={(e) => setF({ ...f, difficulty: e.target.value })}>
          {["All", "Easy", "Medium", "Hard"].map((d) => (
            <option key={d} value={d}>
              {d === "All" ? "All levels" : d}
            </option>
          ))}
        </select>
        <select aria-label="Status" className="input w-auto" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
          {[
            ["All", "All statuses"],
            ["todo", "To do"],
            ["attempted", "Attempted"],
            ["solved", "Solved"],
          ].map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
        <button className={`btn-ghost ${f.bookmarked ? "border-amber-300 bg-amber-50" : ""}`} aria-pressed={f.bookmarked} onClick={() => setF({ ...f, bookmarked: !f.bookmarked })}>
          <Bookmark className="size-4" /> Bookmarked
        </button>
        <button className="btn-accent" onClick={pickRandom}>
          <Shuffle className="size-4" /> Random unsolved
        </button>
      </div>
      <ErrorNote error={error} />

      <div className="space-y-3">
        {data.topics.map((topic) => {
          const all = data.problems.filter((p) => p.topic === topic);
          const rows = filtered.filter((p) => p.topic === topic);
          if (!rows.length) return null;
          const done = all.filter((p) => st(p.id) === "solved").length;
          const open = filtering || openTopic === topic;
          return (
            <div key={topic} className="card p-0">
              <button className="flex w-full items-center gap-4 p-4 text-left" aria-expanded={open} onClick={() => setOpenTopic(openTopic === topic ? null : topic)}>
                <div className="flex-1">
                  <div className="font-bold text-navy-900">{topic}</div>
                  <div className="mt-1.5 max-w-sm">
                    <ProgressBar value={Math.round((done / all.length) * 100)} color="bg-brand-500" />
                  </div>
                </div>
                <span className="text-sm font-semibold text-navy-900">
                  {done} / {all.length}
                </span>
                <ChevronDown className={`size-5 text-slate-400 transition ${open ? "rotate-180" : ""}`} />
              </button>
              {open && (
                <div className="divide-y divide-slate-100 border-t border-slate-100">
                  {rows.map((p) => {
                    const pr = progress[p.id] || {};
                    return (
                      <div key={p.id} className="px-4 py-2.5">
                        <div className="flex items-center gap-3">
                          <button aria-label={`Status: ${st(p.id)}. Change`} title="Change status" onClick={() => update(p.id, { status: NEXT[st(p.id)] })}>
                            {STATUS_ICON[st(p.id)]}
                          </button>
                          <a href={p.url} target="_blank" rel="noreferrer" className={`flex flex-1 items-center gap-1 text-sm font-medium hover:underline ${st(p.id) === "solved" ? "text-slate-500" : "text-navy-900"}`}>
                            {p.title} <ExternalLink className="size-3 text-slate-400" />
                          </a>
                          <span className={`chip ${DIFF[p.difficulty]}`}>{p.difficulty}</span>
                          <button aria-label="Notes" title="Notes" onClick={() => setNotesFor(notesFor === p.id ? null : p.id)} className={pr.notes ? "text-brand-600" : "text-slate-300 hover:text-slate-500"}>
                            <NotebookPen className="size-4" />
                          </button>
                          <button aria-label={pr.bookmarked ? "Remove bookmark" : "Bookmark"} aria-pressed={!!pr.bookmarked} onClick={() => update(p.id, { bookmarked: !pr.bookmarked })} className={pr.bookmarked ? "text-amber-500" : "text-slate-300 hover:text-slate-500"}>
                            <Bookmark className="size-4" fill={pr.bookmarked ? "currentColor" : "none"} />
                          </button>
                        </div>
                        {notesFor === p.id && <Notes key={p.id} initial={pr.notes || ""} onSave={(notes) => update(p.id, { notes })} />}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
        {!filtered.length && <div className="card py-10 text-center text-sm text-slate-500">No problems match these filters.</div>}
      </div>
    </div>
  );
}

function Notes({ initial, onSave }) {
  const [text, setText] = useState(initial);
  return (
    <div className="mt-2 space-y-2 pl-8">
      <textarea className="input h-20 resize-y text-sm" placeholder="Approach, complexity, edge cases..." value={text} onChange={(e) => setText(e.target.value)} />
      <button className="btn-ghost text-xs" disabled={text === initial} onClick={() => onSave(text)}>
        Save notes
      </button>
    </div>
  );
}
