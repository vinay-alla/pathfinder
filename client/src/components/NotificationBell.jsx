import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Bell, CalendarClock } from "lucide-react";
import { STATUS_STYLE, fmtWhen, useNotifications } from "../lib/notifications.js";

const EMPTY = {
  student: "No updates yet. Keep your profile visible to recruiters, apply to jobs, and invite a mentor from Mentors & College.",
  recruiter: "No updates yet. You'll hear here when someone applies to one of your jobs.",
  college: "No updates yet. You'll hear here when an admin verifies your institution.",
};

export default function NotificationBell({ role = "student" }) {
  const { items, unread, markSeen } = useNotifications(true);
  const [open, setOpen] = useState(false);

  // Opening the panel marks everything as read
  const toggle = () => {
    setOpen((o) => !o);
    if (!open && unread) markSeen();
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        className="relative grid size-10 place-items-center rounded-full text-ink-900 transition hover:bg-white/60"
      >
        <Bell className="size-5" />
        {unread > 0 && (
          <span className="absolute top-1 right-1 grid min-w-4 place-items-center rounded-full bg-aqua-500 px-1 text-[10px] leading-4 font-bold text-onblaze ring-2 ring-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && <button type="button" tabIndex={-1} aria-label="Close notifications" className="fixed inset-0 z-10 cursor-default" onClick={() => setOpen(false)} />}
      {open && (
        <div role="dialog" aria-label="Notifications" className="glass-strong absolute right-0 z-20 mt-3 w-[min(22rem,calc(100vw-2rem))] rounded-3xl p-2">
          <div className="px-3 pt-2 pb-1 text-[10px] font-semibold text-ink-700">Updates</div>
          {items.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-slate-500">
              {EMPTY[role]}
            </p>
          ) : (
            <ul className="max-h-96 overflow-y-auto">
              {items.map((n) => {
                const st = STATUS_STYLE[n.status] || STATUS_STYLE.feedback;
                const to = n.to || (n.status === "feedback" || n.status === "goal" ? "/app/mentoring" : "");
                return (
                  <li key={n.id} className="flex gap-3 rounded-2xl px-3 py-2.5 hover:bg-white/60">
                    <span aria-hidden className="mt-0.5 text-lg">
                      {st.emoji}
                    </span>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="text-ink-950">
                        {to ? (
                          <Link to={to} className="font-bold hover:underline" onClick={() => setOpen(false)}>
                            {n.recruiter}
                          </Link>
                        ) : (
                          <b>{n.recruiter}</b>
                        )}
                        {n.company && <span className="text-slate-500"> · {n.company}</span>} {n.message}.
                      </p>
                      {n.interviewAt && (
                        <p className="mt-1 flex items-center gap-1 text-xs font-medium text-aqua-800">
                          <CalendarClock className="size-3.5" /> {fmtWhen(n.interviewAt)} · {n.interviewMode}
                        </p>
                      )}
                      {n.dueAt && (
                        <p className="mt-1 flex items-center gap-1 text-xs font-medium text-aqua-800">
                          <CalendarClock className="size-3.5" /> Due {fmtWhen(n.dueAt)}
                        </p>
                      )}
                      <p className="mt-0.5 text-[11px] text-slate-600">{fmtWhen(n.at)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
