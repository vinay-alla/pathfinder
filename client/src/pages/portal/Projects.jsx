import { useCallback, useEffect, useState } from "react";
import { FolderGit2, Github, LayoutGrid, ShieldCheck } from "lucide-react";
import { api, post } from "../../lib/api.js";
import { ErrorNote, PageHeader, ProgressBar } from "../../components/ui.jsx";
import Spinner from "../../components/Spinner.jsx";
import Recommend from "./projects/Recommend.jsx";
import { DIFF_CHIP } from "../../lib/constants.js";
import ProjectDetail from "./projects/ProjectDetail.jsx";
import SkillVault from "./projects/SkillVault.jsx";
import Catalog from "./projects/Catalog.jsx";
import GitHubPanel from "./projects/GitHubPanel.jsx";

const FILTERS = ["All", "Beginner", "Intermediate", "Advanced"];

export default function Projects() {
  const [tab, setTab] = useState("projects");
  const [options, setOptions] = useState(null);
  const [projects, setProjects] = useState(null);
  const [vault, setVault] = useState(null);
  const [recs, setRecs] = useState(null);
  const [filter, setFilter] = useState("All");
  const [open, setOpen] = useState(null);
  const [error, setError] = useState("");

  const loadVault = useCallback(() => api("/projects/vault").then(setVault).catch(() => {}), []);

  useEffect(() => {
    Promise.all([api("/projects/options"), api("/projects")])
      .then(([o, p]) => {
        setOptions(o);
        setProjects(p.projects);
      })
      .catch((e) => setError(e.message));
    loadVault();
  }, [loadVault]);

  const start = async (rec) => {
    const { project } = await post("/projects", { project: rec });
    setProjects((ps) => [project, ...ps]);
    setOpen(project);
  };

  // Keep the list and vault in sync with changes made in the detail view
  const onChange = (project, removedId) => {
    setProjects((ps) => (project ? ps.map((x) => (x._id === project._id ? project : x)) : ps.filter((x) => x._id !== removedId)));
    loadVault();
  };

  if (!options || !projects) return error ? <ErrorNote error={error} /> : <div className="grid h-64 place-items-center"><Spinner /></div>;

  const shown = projects.filter((p) => filter === "All" || p.difficulty === filter);

  return (
    <div className="space-y-6">
      <PageHeader
        tag="Project Library Module"
        title="Project Library & Recommendations"
        subtitle="Generate portfolio-ready project ideas, build them milestone by milestone, and turn finished work into verified skills."
        right={
          <div className="glass flex flex-wrap gap-1 rounded-full p-1">
            <button className={`pill-tab ${tab === "projects" ? "pill-tab-active" : ""}`} onClick={() => setTab("projects")}>
              <FolderGit2 className="size-4" /> Projects
            </button>
            <button className={`pill-tab ${tab === "catalog" ? "pill-tab-active" : ""}`} onClick={() => setTab("catalog")}>
              <LayoutGrid className="size-4" /> Catalog
            </button>
            <button className={`pill-tab ${tab === "github" ? "pill-tab-active" : ""}`} onClick={() => setTab("github")}>
              <Github className="size-4" /> GitHub
            </button>
            <button className={`pill-tab ${tab === "vault" ? "pill-tab-active" : ""}`} onClick={() => setTab("vault")}>
              <ShieldCheck className="size-4" /> Skill Vault
              {vault?.verifiedCount > 0 && <span className={`chip ${tab === "vault" ? "bg-white/20" : "bg-emerald-50 text-emerald-700"}`}>{vault.verifiedCount}</span>}
            </button>
          </div>
        }
      />

      {tab === "catalog" && <Catalog onStart={start} existingTitles={new Set(projects.map((p) => p.title))} />}
      {tab === "github" && <GitHubPanel onImport={start} existingUrls={new Set(projects.map((p) => p.repoUrl).filter(Boolean))} />}

      {tab === "projects" ? (
        <>
          <Recommend options={options} recs={recs} setRecs={setRecs} onStart={start} />

          <div className="card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-bold text-ink-900">Your project library ({projects.length})</h2>
              <div className="glass flex gap-1 rounded-full p-1">
                {FILTERS.map((f) => (
                  <button key={f} className={`rounded-lg px-3 py-1 text-xs font-medium ${filter === f ? "bg-ink-900 text-white" : "text-slate-600"}`} onClick={() => setFilter(f)}>
                    {f}
                  </button>
                ))}
              </div>
            </div>
            {shown.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                {projects.length ? "No projects at this difficulty." : "No projects yet. Generate recommendations above and start one."}
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {shown.map((p) => {
                  const done = p.milestones.filter((m) => m.done).length;
                  const pct = Math.round((done / p.milestones.length) * 100);
                  return (
                    <button key={p._id} onClick={() => setOpen(p)} className="rounded-xl border border-ink-950/10 p-4 text-left transition hover:border-aqua-500 hover:shadow-sm">
                      <div className="flex flex-wrap gap-1.5">
                        <span className={`chip ${DIFF_CHIP[p.difficulty]}`}>{p.difficulty}</span>
                        <span className="chip bg-ink-50 text-ink-700">{p.domain}</span>
                        <span className={`chip ml-auto ${p.status === "completed" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                          {p.status === "completed" ? "Completed" : "In progress"}
                        </span>
                      </div>
                      <div className="mt-2 font-bold text-ink-900">{p.title}</div>
                      <p className="mt-1 line-clamp-2 text-xs text-slate-500">{p.summary}</p>
                      <div className="mt-3 flex items-center gap-3">
                        <div className="flex-1">
                          <ProgressBar value={pct} color={p.status === "completed" ? "bg-emerald-500" : "bg-ink-600"} />
                        </div>
                        <span className="text-xs font-semibold text-ink-900">
                          {done}/{p.milestones.length}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      ) : tab === "vault" && (
        <SkillVault vault={vault} onOpenProject={(id) => setOpen(projects.find((p) => p._id === id) || null)} />
      )}

      {open && <ProjectDetail key={open._id} project={open} onClose={() => setOpen(null)} onChange={onChange} />}
    </div>
  );
}
