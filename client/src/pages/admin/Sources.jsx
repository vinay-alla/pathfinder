import { useEffect, useState } from "react";
import { CheckCircle2, CircleAlert, CircleSlash, RefreshCw } from "lucide-react";
import { api } from "../../lib/api.js";
import { ago } from "../../lib/time.js";
import Spinner from "../../components/Spinner.jsx";
import { ErrorNote, LoadingButton } from "../../components/ui.jsx";
import AdminTabs from "./AdminTabs.jsx";

const when = (d) => (d ? ago(d) : "never");
const clock = (d) => new Date(d).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
const JOB_NAMES = { refreshJobs: "Live job listings", aggregateDemand: "Skill demand", syncProfiles: "Coding profiles" };

export default function Sources() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    api("/admin/sources").then(setData).catch((e) => setError(e.message));
  }, []);

  const run = async (id) => {
    setBusy(id);
    setError("");
    setNote("");
    try {
      const r = await api(`/admin/jobs/${id}/run`, { method: "POST" });
      setData(r.sources);
      if (r.ok) setNote(describe(id, r.result));
      else setError(`${JOB_NAMES[id]}: ${r.error}`);
    } catch (e) {
      setError(e.message);
    }
    setBusy("");
  };

  return (
    <div className="space-y-6">
      <AdminTabs title="Data sources" subtitle="Where live data comes from, when it last arrived, and what went wrong." />
      <ErrorNote error={error} />
      {note && <p role="status" className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{note}</p>}
      {!data ? (
        !error && <div className="grid h-40 place-items-center"><Spinner /></div>
      ) : (
        <>
          {!data.schedule && (
            <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
              INTERNAL_CRON_TOKEN isn&apos;t set, so GitHub can&apos;t start these jobs. They only run while the server happens to be awake.
            </p>
          )}
          <div className="grid gap-6 lg:grid-cols-2">
            {data.feeds.map((f) => (
              <Source key={f.id} s={f} items={`${f.items.toLocaleString("en-IN")} ${f.items === 1 ? "listing" : "listings"} now`}>
                <Row label="Last worked">{when(f.okAt)}</Row>
                <Row label="Last result">{f.last ? `${f.last.fetched} read, ${f.last.kept} kept, ${f.last.added} new` : "none yet"}</Row>
                <Row label="Attempts">{f.runs ? `${f.runs}, ${f.failures} failed` : "none yet"}</Row>
                <Row label="Can be asked again">{f.nextAt ? `at ${clock(f.nextAt)} (the source's limit)` : "now"}</Row>
              </Source>
            ))}
            {data.profiles.map((p) => (
              <Source key={p.id} s={p} items={`${p.items.toLocaleString("en-IN")} linked`}>
                <Row label="Last refresh">{p.last ? `${p.last.synced} of ${p.last.due} due` : "none yet"}</Row>
                <Row label="Limit">{p.limit}</Row>
              </Source>
            ))}
          </div>
          <section className="card">
            <h2 className="mb-4 font-bold text-ink-900">Refresh jobs</h2>
            <ul className="divide-y divide-slate-100">
              {data.jobs.map((j) => (
                <li key={j.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-4 first:pt-0 last:pb-0">
                  <div className="min-w-60 flex-1">
                    <div className="font-semibold text-ink-900">{JOB_NAMES[j.id] || j.id}</div>
                    <p className="text-sm text-slate-600">{j.about}, every {j.everyHours} hours.</p>
                    <p className={`mt-1 text-sm ${j.error ? "text-red-700" : "text-slate-500"}`}>
                      {j.error ? `Failed ${when(j.finishedAt)}: ${j.error}` : j.okAt ? `Finished ${when(j.okAt)}` : "Hasn't run yet"}
                    </p>
                  </div>
                  <LoadingButton className="btn-ghost" aria-label={`Refresh now: ${JOB_NAMES[j.id] || j.id}`} loading={busy === j.id} loadingText="Refreshing..." disabled={Boolean(busy)} onClick={() => run(j.id)}>
                    <RefreshCw className="size-4" /> Refresh now
                  </LoadingButton>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function describe(id, result) {
  if (id === "refreshJobs") {
    const added = (result?.feeds || []).reduce((n, s) => n + (s.added || 0), 0);
    const waiting = (result?.feeds || []).filter((s) => s.skipped).length;
    return `Done. ${added} new ${added === 1 ? "listing" : "listings"}.${waiting ? ` ${waiting} ${waiting === 1 ? "source was" : "sources were"} asked too recently to ask again.` : ""}`;
  }
  return `${JOB_NAMES[id] || id}: done.`;
}

function Source({ s, items, children }) {
  const [Icon, color, text] = !s.enabled
    ? [CircleSlash, "text-slate-500", "Turned off"]
    : s.pausedUntil
      ? [CircleAlert, "text-amber-700", `Failing, left alone until ${clock(s.pausedUntil)}`]
      : s.error
        ? [CircleAlert, "text-amber-700", "Last try failed"]
        : [CheckCircle2, "text-emerald-700", s.okAt || s.last ? "Working" : "Ready"];
  return (
    <section className="card" aria-label={s.name}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-bold text-ink-900">
          <a className="underline-offset-4 hover:underline" href={s.homepage} target="_blank" rel="noreferrer">{s.name}</a>
        </h2>
        <span className={`flex items-center gap-1 text-xs font-semibold ${color}`}>
          <Icon className="size-3.5" /> {text}
        </span>
      </div>
      <p className="mt-1 text-sm text-slate-600">{s.about}</p>
      <div className="mt-4 text-2xl font-black tracking-tight text-ink-950">{items}</div>
      <dl className="mt-3 space-y-1.5 text-sm">{children}</dl>
      {s.error && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800">{s.error}{s.errorAt ? ` (${when(s.errorAt)})` : ""}</p>}
    </section>
  );
}

const Row = ({ label, children }) => (
  <div className="flex justify-between gap-4">
    <dt className="text-slate-500">{label}</dt>
    <dd className="text-right text-ink-900">{children}</dd>
  </div>
);
