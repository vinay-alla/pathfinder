import { useState } from "react";
import { CheckCircle2, Circle, FileText, FolderTree, Layers, ShieldCheck, Trash2, Vault, X } from "lucide-react";
import { api, post } from "../../../lib/api.js";
import { ErrorNote, LoadingButton, ProgressBar } from "../../../components/ui.jsx";
import Modal from "../../../components/Modal.jsx";
import { DIFF_CHIP } from "../../../lib/constants.js";
import GitQuickStart from "./GitQuickStart.jsx";

export default function ProjectDetail({ project: initial, onClose, onChange }) {
  const [p, setP] = useState(initial);
  const [links, setLinks] = useState({ repoUrl: initial.repoUrl || "", demoUrl: initial.demoUrl || "", notes: initial.notes || "" });
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const done = p.milestones.filter((m) => m.done).length;
  const pct = Math.round((done / p.milestones.length) * 100);
  const completed = p.status === "completed";

  const apply = (project, note = "") => {
    setP(project);
    onChange(project);
    setMsg(note);
    setError("");
  };

  const run = async (key, fn) => {
    setBusy(key);
    setError("");
    setMsg("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  const toggle = (i) =>
    run(`m${i}`, async () => {
      const r = await api(`/projects/${p._id}/milestones/${i}`, { method: "PATCH", body: { done: !p.milestones[i].done } });
      apply(r.project);
    });

  const linksDirty = links.repoUrl !== (p.repoUrl || "") || links.demoUrl !== (p.demoUrl || "") || links.notes !== (p.notes || "");
  const saveLinks = async () => {
    if (!linksDirty) return;
    const r = await api(`/projects/${p._id}`, { method: "PATCH", body: links });
    apply(r.project);
  };

  return (
    <Modal label={p.title} onClose={onClose} align="top" className="glass-strong mx-auto my-6 max-w-4xl space-y-5 rounded-[2rem] p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap gap-1.5">
              <span className={`chip ${DIFF_CHIP[p.difficulty]}`}>{p.difficulty}</span>
              <span className="chip bg-ink-50 text-ink-700">Domain: {p.domain}</span>
              <span className={`chip ${completed ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{completed ? "Completed" : "In progress"}</span>
            </div>
            <h2 className="mt-2 text-2xl font-extrabold text-ink-900">{p.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{p.summary}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-ink-50" aria-label="Close">
            <X className="size-5" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {p.techTags.map((t) => (
            <span key={t} className="chip border border-ink-950/10 text-slate-600">
              {t}
            </span>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl bg-white/50 p-4">
            <div className="label flex items-center gap-1">
              <Layers className="size-3.5" /> Key features
            </div>
            <ul className="list-disc space-y-1 pl-5 text-sm text-slate-600">
              {p.features.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </div>
          {p.architecture && (
            <div className="theme-fixed rounded-xl bg-ink-950 p-4">
              <div className="mb-1.5 flex items-center gap-1 text-[11px] font-semibold text-ink-200">
                <FolderTree className="size-3.5" /> Suggested structure
              </div>
              <pre role="region" aria-label="Architecture" tabIndex={0} className="overflow-x-auto font-mono text-xs leading-relaxed text-ink-50">{p.architecture}</pre>
            </div>
          )}
        </div>

        {/* Milestones */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-bold text-ink-900">
              <ShieldCheck className="size-5 text-emerald-700" /> Project verification milestones ({p.milestones.length})
            </h3>
            <span className="chip bg-emerald-50 text-emerald-700">
              Progress: {done}/{p.milestones.length} completed ({pct}%)
            </span>
          </div>
          <ProgressBar value={pct} color="bg-emerald-500" />
          <p className="text-xs text-slate-500">Milestones are unique to this project. Mark each one complete once its acceptance criterion is met.</p>
          <div className="space-y-2">
            {p.milestones.map((m, i) => (
              <div key={i} className={`flex items-start gap-3 rounded-xl border p-3 ${m.done ? "border-emerald-200 bg-emerald-50/60" : "border-ink-950/10"}`}>
                {m.done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-700" /> : <Circle className="mt-0.5 size-5 shrink-0 text-slate-300" />}
                <div className={`min-w-0 flex-1 text-sm ${m.done ? "text-emerald-800 line-through decoration-emerald-400" : "text-slate-700"}`}>
                  <b>{m.title}</b>: {m.detail}
                </div>
                {!completed && (
                  <LoadingButton
                    loading={busy === `m${i}`}
                    loadingText=""
                    className={`shrink-0 px-3 py-1.5 text-xs ${m.done ? "btn border border-emerald-300 bg-white text-emerald-700" : "btn-accent"}`}
                    onClick={() => toggle(i)}
                  >
                    {m.done ? "✓ Completed" : "Mark as complete"}
                  </LoadingButton>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Evidence */}
        <div className="space-y-3 rounded-xl border border-ink-950/10 p-4">
          <h3 className="font-bold text-ink-900">Evidence</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="label">Repository link (required to submit)</span>
              <input className="input" placeholder="https://github.com/you/project" value={links.repoUrl} disabled={completed} onChange={(e) => setLinks({ ...links, repoUrl: e.target.value })} />
            </label>
            <label className="block">
              <span className="label">Live demo link</span>
              <input className="input" placeholder="https://your-app.vercel.app" value={links.demoUrl} disabled={completed} onChange={(e) => setLinks({ ...links, demoUrl: e.target.value })} />
            </label>
          </div>
          <label className="block">
            <span className="label">Notes (what you learned, challenges)</span>
            <textarea className="input h-20 resize-y" value={links.notes} onChange={(e) => setLinks({ ...links, notes: e.target.value })} />
          </label>
          {linksDirty && (
            <LoadingButton loading={busy === "links"} loadingText="Saving..." className="btn-ghost text-xs" onClick={() => run("links", async () => saveLinks().then(() => setMsg("Links saved.")))}>
              Save links & notes
            </LoadingButton>
          )}
        </div>

        <GitQuickStart project={p} />

        <ErrorNote error={error} />
        {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{msg}</div>}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap gap-2">
            {!completed && (
              <button
                className="btn border border-red-200 bg-red-50 text-xs text-red-700 hover:bg-red-100"
                onClick={() =>
                  confirm(`Remove "${p.title}" from your library? Its Skill Vault evidence will be removed too.`) &&
                  run("delete", async () => {
                    await api(`/projects/${p._id}`, { method: "DELETE" });
                    onChange(null, p._id);
                    onClose();
                  })
                }
              >
                <Trash2 className="size-4" /> Remove
              </button>
            )}
            <LoadingButton
              loading={busy === "resume"}
              loadingText="Adding..."
              className="btn-ghost text-xs"
              disabled={done === 0}
              onClick={() =>
                run("resume", async () => {
                  await saveLinks();
                  await post(`/projects/${p._id}/add-to-resume`, {});
                  setMsg("Added to your resume with starter bullets and skills. Polish the bullets in ATS Resume → AI Rewriter.");
                })
              }
            >
              <FileText className="size-4" /> Add to resume
            </LoadingButton>
          </div>
          <div className="flex flex-wrap gap-2">
            <LoadingButton
                loading={busy === "evidence"}
                loadingText="Saving..."
                className="btn-ghost text-xs"
                disabled={done === 0}
                onClick={() =>
                  run("evidence", async () => {
                    await saveLinks();
                    const r = await post(`/projects/${p._id}/evidence`, {});
                    apply(
                      r.project,
                      r.verified ? "Your repository checks out, so these skills are verified." : completed ? `Not verified yet. ${r.reason}` : `Saved progress evidence for ${r.vaultEntries} skills to your Skill Vault.`
                    );
                  })
                }
              >
                <Vault className="size-4" /> {completed ? "Check repository again" : "Save evidence to Skill Vault"}
              </LoadingButton>
            {!completed && (
              <LoadingButton
                loading={busy === "complete"}
                loadingText="Submitting..."
                className="btn-primary text-xs"
                onClick={() =>
                  run("complete", async () => {
                    await saveLinks();
                    const r = await post(`/projects/${p._id}/complete`, {});
                    apply(r.project, r.verified ? "Project submitted. We checked your repository, so its skills are now verified." : `Project submitted and saved as evidence. To verify its skills: ${r.reason}`);
                  })
                }
              >
                Submit completed project ✓
              </LoadingButton>
            )}
          </div>
        </div>
    </Modal>
  );
}
