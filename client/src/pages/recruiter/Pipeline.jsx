import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, GripVertical } from "lucide-react";
import { api } from "../../lib/api.js";
import { ErrorNote, PageHeader } from "../../components/ui.jsx";
import Spinner from "../../components/Spinner.jsx";
import { Avatar, ScheduleModal } from "./shared.jsx";
import { useLive } from "../../lib/realtime.js";
import { STATUS_META, fmtDate, updateStatus } from "./status.js";

export default function Pipeline() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(null);
  const [over, setOver] = useState(null);
  const [scheduling, setScheduling] = useState(null);

  const load = useCallback(() => api("/recruiter/pipeline").then(setData).catch((e) => setError(e.message)), []);
  useEffect(() => {
    load();
  }, [load]);
  // Moves made in another tab or on another device, and new applicants. Never redraw mid-drag.
  useLive("pipeline", () => !dragging && load());

  const move = async (c, status) => {
    if (c.status === status) return;
    // Interviews need a time, so moving there opens the scheduler instead
    if (status === "interview") return setScheduling(c);
    setError("");
    // Optimistic update so the card moves immediately
    setData((d) => {
      const board = Object.fromEntries(Object.entries(d.board).map(([s, list]) => [s, list.filter((x) => x.id !== c.id)]));
      board[status] = [{ ...c, status }, ...board[status]];
      return { ...d, board };
    });
    try {
      await updateStatus(c.id, { status });
    } catch (e) {
      setError(e.message);
      load();
    }
  };

  if (!data) return error ? <ErrorNote error={error} /> : <div className="grid h-64 place-items-center"><Spinner /></div>;

  return (
    <div className="space-y-6">
      <PageHeader
        tag="Recruiter"
        title="Interview Pipeline"
        subtitle="Drag candidates between stages, or use the menu on each card. New shows applicants and strong matches (60+)."
      />
      <ErrorNote error={error} />
      <div className="grid gap-4 overflow-x-auto pb-2 md:grid-cols-5">
        {data.statuses.map((s) => {
          const meta = STATUS_META[s];
          const list = data.board[s];
          return (
            <div
              key={s}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(s);
              }}
              onDragLeave={() => setOver((o) => (o === s ? null : o))}
              onDrop={() => {
                setOver(null);
                if (dragging) move(dragging, s);
                setDragging(null);
              }}
              className={`min-h-64 min-w-56 rounded-2xl border-2 p-3 transition ${over === s ? "border-aqua-500 bg-ink-50/60" : "border-transparent bg-white/25"}`}
            >
              <div className="mb-3 flex items-center justify-between px-1">
                <span className="flex items-center gap-2 text-sm font-bold text-ink-900">
                  <span className={`size-2.5 rounded-full ${meta.bar}`} /> {meta.label}
                </span>
                <span className="chip bg-white text-slate-500">{list.length}</span>
              </div>
              <div className="space-y-2">
                {list.map((c) => (
                  <div
                    key={c.id}
                    draggable
                    onDragStart={() => setDragging(c)}
                    onDragEnd={() => setDragging(null)}
                    className="glass cursor-grab rounded-2xl p-3 active:cursor-grabbing"
                  >
                    <div className="flex items-start gap-2">
                      <GripVertical className="mt-1 size-4 shrink-0 text-slate-300" />
                      <Avatar name={c.name} size="size-8 text-xs" />
                      <div className="min-w-0 flex-1">
                        <Link to={`/app/candidates/${c.id}`} className="block truncate text-sm font-semibold text-ink-900 hover:text-ink-600">
                          {c.name}
                        </Link>
                        <div className="truncate text-[11px] text-slate-600">{c.targetRole}</div>
                      </div>
                      <span className="text-xs font-bold text-ink-900">{c.employability}</span>
                    </div>
                    {s === "interview" && c.interviewAt && (
                      <div className="mt-2 flex items-center gap-1 text-[11px] text-ink-600">
                        <CalendarClock className="size-3" /> {fmtDate(c.interviewAt)} · {c.interviewMode}
                      </div>
                    )}
                    <select
                      className="mt-2 w-full rounded-lg border border-ink-950/10 bg-white/50 px-2 py-1 text-xs"
                      value={c.status}
                      onChange={(e) => move(c, e.target.value)}
                      aria-label={`Move ${c.name}`}
                    >
                      {data.statuses.map((x) => (
                        <option key={x} value={x}>
                          Move to: {STATUS_META[x].label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
                {list.length === 0 && <p className="px-1 py-6 text-center text-xs text-slate-500">Drop candidates here</p>}
              </div>
            </div>
          );
        })}
      </div>

      {scheduling && (
        <ScheduleModal
          candidate={scheduling}
          onClose={() => setScheduling(null)}
          onDone={() => {
            setScheduling(null);
            load();
          }}
        />
      )}
    </div>
  );
}
