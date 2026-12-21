import { GraduationCap } from "lucide-react";

export default function Logo({ light = false, subtitle = true }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-navy-900 text-white shadow">
        <GraduationCap className="size-5" />
      </div>
      <div className="leading-tight">
        <div className={`text-lg font-extrabold ${light ? "text-white" : "text-navy-900"}`}>
          Path<span className="text-brand-500">finder</span>
        </div>
        {subtitle && (
          <div className={`hidden text-[9px] font-semibold tracking-[0.18em] uppercase sm:block ${light ? "text-ink-200" : "text-brand-500"}`}>
            AI Employability Operating System
          </div>
        )}
      </div>
    </div>
  );
}
