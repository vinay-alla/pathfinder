import { GraduationCap } from "lucide-react";

export default function Logo({ light = false, subtitle = true }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-marigold-400 to-marigold-600 text-aubergine-950 shadow-sm shadow-marigold-600/30">
        <GraduationCap className="size-5" />
      </div>
      <div className="leading-tight">
        <div className={`text-lg font-extrabold ${light ? "text-white" : "text-aubergine-900"}`}>
          Path<span className={light ? "text-marigold-400" : "text-marigold-600"}>finder</span>
        </div>
        {subtitle && (
          <div className={`text-[9px] font-semibold tracking-[0.18em] uppercase ${light ? "text-aubergine-200" : "text-aubergine-600"}`}>
            AI Employability Operating System
          </div>
        )}
      </div>
    </div>
  );
}
