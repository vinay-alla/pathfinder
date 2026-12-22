const fmtDay = (d) => new Date(d + "T00:00").toLocaleDateString("en-IN", { day: "numeric", month: "short" });

/** One bar a day, with a tooltip each and the numbers announced to screen readers. data: [{ day, n }] */
export default function DayBars({ data }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  return (
    <>
      <p className="sr-only">{data.map((d) => `${fmtDay(d.day)}: ${d.n}`).join(", ")}</p>
      <div aria-hidden className="flex h-40 items-end gap-[3px]">
        {data.map((d) => (
          <div key={d.day} className="group relative flex h-full flex-1 items-end">
            <div
              className="w-full rounded-t-[4px] bg-ink-600 transition group-hover:bg-aqua-500"
              style={{ height: d.n ? `max(${(d.n / max) * 100}%, 4px)` : "2px", opacity: d.n ? 1 : 0.25 }}
            />
            <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 rounded-lg bg-ink-950 px-2 py-1 text-[11px] whitespace-nowrap text-white group-hover:block">
              {fmtDay(d.day)}: {d.n}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-slate-600">
        <span>{fmtDay(data[0].day)}</span>
        <span>Today</span>
      </div>
    </>
  );
}
