import { useLiveStatus } from "../lib/realtime.js";

const LOOK = {
  live: ["bg-emerald-500", "Live", "Connected. Updates arrive as they happen."],
  connecting: ["bg-amber-400", "Connecting", "Connecting to live updates."],
  offline: ["bg-slate-400", "Not live", "Live updates are paused. Notifications are checked every minute until the connection is back."],
};

export default function LiveIndicator() {
  const look = LOOK[useLiveStatus()];
  if (!look) return null;
  const [dot, label, title] = look;
  return (
    <span className="flex items-center gap-1.5 text-xs text-slate-600" title={title}>
      <span className={`size-2 rounded-full ${dot}`} aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">{label}</span>
    </span>
  );
}
