import { useState } from "react";
import { CalendarDays, CheckCircle2, ChevronDown, Circle, ExternalLink, Layers, Sparkles, TrendingUp } from "lucide-react";
import { api, post } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import { LEVELS, ROLES } from "../../lib/constants.js";
import { DemandChip, DemandSource } from "../../components/MarketPulse.jsx";
import { demandIn, useDemand } from "../../lib/demand.js";
import { ErrorNote, LoadingButton, MockNote, PageHeader, ProgressBar, Ring, Select } from "../../components/ui.jsx";

export default function Roadmap() {
  const { user, setUser } = useAuth();
  const [role, setRole] = useState(user.targetRole || ROLES[3]);
  const [level, setLevel] = useState(user.level || "beginner");
  const [hours, setHours] = useState(user.studyHours || 2);
  const [roadmap, setRoadmap] = useState(user.roadmap?.stages?.length ? user.roadmap : null);
  const [mock, setMock] = useState(false);
  const [open, setOpen] = useState(0);
  const [loading, setLoading] = useState(false);
  const [today] = useState(() => Date.now());
  const [error, setError] = useState("");

  const generate = async () => {
    setLoading(true);
    setError("");
    try {
      const r = await post("/ai/roadmap", { role, level, hours });
      setRoadmap(r.roadmap);
      setMock(r.mock);
      setOpen(0);
      setUser({ ...user, targetRole: role, level, studyHours: hours, roadmap: r.roadmap });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const toggle = async (stage, topic, done) => {
    setError("");
    try {
      const r = await api("/ai/roadmap/topic", { method: "PATCH", body: { stage, topic, done } });
      setRoadmap(r.roadmap);
      setUser({ ...user, roadmap: r.roadmap });
    } catch (e) {
      setError(e.message);
    }
  };

  const demand = useDemand(user.targetRole || role);
  const stages = roadmap?.stages || [];
  const topics = stages.flatMap((s) => s.topics);
  const progress = topics.length ? Math.round((topics.filter((t) => t.done).length / topics.length) * 100) : 0;
  const stagesDone = stages.filter((s) => s.topics.every((t) => t.done)).length;
  const current = stages.find((s) => !s.topics.every((t) => t.done));
  const totalHours = stages.reduce((s, x) => s + (x.hours || 0), 0);
  const eta = new Date(today + (totalHours / Math.max(0.5, hours)) * 864e5);

  return (
    <div className="space-y-6">
      <PageHeader tag="AI Placement Roadmap Engine" title="AI Personalized Placement Roadmap" subtitle="Adaptive learning journey tailored to your target role, skill level and study availability." />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card space-y-4 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-3">
            <Select label="Target role" value={role} onChange={setRole} options={ROLES} />
            <Select label="Skill level" value={level} onChange={setLevel} options={LEVELS.map((l) => [l.id, l.title])} />
            <label className="block">
              <span className="label">Study hours · {hours} hrs/day</span>
              <input type="range" min="0.5" max="8" step="0.5" value={hours} onChange={(e) => setHours(Number(e.target.value))} className="mt-3 w-full accent-ink-600" />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <LoadingButton loading={loading} loadingText="Generating roadmap..." onClick={generate}>
              <Sparkles className="size-4" /> {roadmap ? "Regenerate adaptive path" : "Generate my roadmap"}
            </LoadingButton>
            <span className="text-xs text-slate-500">Topics you've finished stay finished when you regenerate.</span>
          </div>
          <ErrorNote error={error} />
        </div>

        <div className="card flex items-center gap-5">
          <Ring value={progress} size={110} label="% done" />
          <div className="space-y-3 text-xs">
            <Stat icon={Layers} label="Current stage" value={current?.title || (stages.length ? "All done 🎉" : "—")} />
            <Stat icon={TrendingUp} label="Stage progress" value={`${stagesDone} of ${stages.length} stages done`} />
            <Stat icon={CalendarDays} label="Target placement" value={stages.length ? eta.toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" }) : "—"} />
          </div>
        </div>
      </div>

      <MockNote show={mock} />

      {stages.length > 0 && (
        <div className="space-y-3">
          {demand?.available && <DemandSource demand={demand} />}
          {stages.map((s, i) => {
            const done = s.topics.filter((t) => t.done).length;
            const pct = s.topics.length ? Math.round((done / s.topics.length) * 100) : 0;
            return (
              <div key={i} className="card p-0">
                <button className="flex w-full items-center gap-4 p-5 text-left" onClick={() => setOpen(open === i ? -1 : i)}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ink-50 text-xs font-bold text-ink-700">
                    Stage
                    <br />
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="font-bold text-ink-900">{s.title}</div>
                    <div className="truncate text-xs text-slate-500">{s.description}</div>
                    <div className="mt-2 max-w-sm">
                      <ProgressBar value={pct} />
                    </div>
                  </div>
                  <div className="text-right text-xs">
                    <span className="chip bg-ink-50 text-ink-700">{s.level}</span>
                    <div className="mt-1 text-slate-500">
                      {pct}% · {s.hours} hrs
                    </div>
                  </div>
                  <ChevronDown className={`size-5 text-slate-500 transition ${open === i ? "rotate-180" : ""}`} />
                </button>

                {open === i && (
                  <div className="space-y-3 border-t border-slate-100 p-5">
                    {s.topics.map((t, j) => (
                      <div key={j} className="rounded-xl border border-ink-950/10 p-4">
                        <div className="flex items-center justify-between gap-3">
                          <span className={`font-medium ${t.done ? "text-slate-500 line-through" : "text-ink-900"}`}>{t.title}</span>
                          <span className="ml-auto">{!t.done && <DemandChip skill={demandIn(demand, t.title)} demand={demand} />}</span>
                          <button onClick={() => toggle(i, j, !t.done)} aria-label="Toggle topic">
                            {t.done ? <CheckCircle2 className="size-5 text-emerald-500" /> : <Circle className="size-5 text-slate-300 hover:text-ink-600" />}
                          </button>
                        </div>
                        {t.resources?.length > 0 && (
                          <div className="mt-3 space-y-1.5">
                            <div className="label">Learning resources</div>
                            {t.resources.map((r, k) => (
                              <a
                                key={k}
                                href={r.url}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center justify-between rounded-lg bg-white/50 px-3 py-2 text-sm hover:bg-ink-50"
                              >
                                <span>
                                  <span className="chip mr-2 bg-white text-slate-500">{r.type}</span>
                                  {r.title}
                                </span>
                                <ExternalLink className="size-3.5 text-ink-600" />
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="flex gap-2">
      <Icon className="mt-0.5 size-4 shrink-0 text-ink-600" />
      <div>
        <div className="text-[10px] font-semibold text-slate-500">{label}</div>
        <div className="font-semibold text-ink-900">{value}</div>
      </div>
    </div>
  );
}
