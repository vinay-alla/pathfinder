import { useCallback, useEffect, useState } from "react";
import { api, post } from "./api.js";

export const STATUS_STYLE = {
  shortlisted: { label: "Shortlisted", chip: "bg-emerald-50 text-emerald-700", emoji: "✨" },
  interview: { label: "Interview", chip: "bg-aqua-50 text-aqua-800", emoji: "📅" },
  hired: { label: "Selected", chip: "bg-ink-50 text-ink-700", emoji: "🎉" },
  rejected: { label: "Closed", chip: "bg-slate-100 text-slate-600", emoji: "🤝" },
  feedback: { label: "Feedback", chip: "bg-ink-50 text-ink-700", emoji: "💬" },
  goal: { label: "Goal", chip: "bg-aqua-50 text-aqua-800", emoji: "🎯" },
  job: { label: "New job", chip: "bg-ink-50 text-ink-700", emoji: "💼" },
  application: { label: "Applicant", chip: "bg-emerald-50 text-emerald-700", emoji: "📨" },
};

export const fmtWhen = (d) =>
  new Date(d).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

/** Notifications (students: recruiters, mentors and new jobs; recruiters: applicants); refreshes every minute and when the tab regains focus */
export function useNotifications(enabled) {
  const [data, setData] = useState({ items: [], unread: 0 });

  const refresh = useCallback(() => {
    if (!enabled) return Promise.resolve();
    return api("/account/notifications")
      .then(setData)
      .catch(() => {});
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = () => api("/account/notifications").then((d) => alive && setData(d)).catch(() => {});
    load();
    const id = setInterval(load, 60_000);
    const onFocus = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      alive = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [enabled]);

  const markSeen = useCallback(async () => {
    setData((d) => ({ unread: 0, items: d.items.map((i) => ({ ...i, unread: false })) }));
    await post("/account/notifications/seen", {}).catch(() => {});
  }, []);

  return { ...data, refresh, markSeen };
}
