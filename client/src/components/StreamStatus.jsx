import { Square } from "lucide-react";
import Spinner from "./Spinner.jsx";

export const Cursor = () => <span aria-hidden="true" className="ml-0.5 inline-block h-[1em] w-0.5 translate-y-[0.15em] bg-current motion-safe:animate-pulse" />;

/** Shown while an AI reply is being written, with a way to stop it. */
export default function StreamStatus({ label, onStop, dark = false }) {
  return (
    <div className={`flex items-center justify-between gap-3 text-xs ${dark ? "text-ink-100" : "text-slate-600"}`}>
      <span className="flex items-center gap-2" role="status">
        <Spinner className="size-4 text-current" /> {label}
      </span>
      <button type="button" className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-semibold ${dark ? "border-white/30 hover:bg-white/10" : "border-slate-300 hover:bg-slate-100"}`} onClick={onStop}>
        <Square className="size-3 fill-current" /> Stop
      </button>
    </div>
  );
}
