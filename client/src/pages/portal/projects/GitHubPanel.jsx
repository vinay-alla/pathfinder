import { useCallback, useEffect, useState } from "react";
import { ExternalLink, Import, RefreshCw, Star } from "lucide-react";
import { api } from "../../../lib/api.js";
import { useAuth } from "../../../lib/auth.jsx";
import { ErrorNote, LoadingButton } from "../../../components/ui.jsx";

// Milestones that turn an existing repository into a recruiter-ready portfolio piece
const POLISH = [
  ["M1 - README", "README explains the problem, features, tech stack and setup steps, with screenshots"],
  ["M2 - Clean history", "Work happens on branches merged through pull requests with clear commit messages"],
  ["M3 - Tests", "Core logic covered by automated tests that pass locally"],
  ["M4 - CI", "GitHub Actions runs lint and tests on every push"],
  ["M5 - Live demo", "Deployed publicly and linked in the repository's About section"],
  ["M6 - Resume bullet", "One impact-focused resume bullet with numbers written for this project"],
].map(([title, detail]) => ({ title, detail }));

/** Link a GitHub username, browse public repositories and import them as projects. */
export default function GitHubPanel({ onImport, existingUrls }) {
  const { user, setUser } = useAuth();
  const [username, setUsername] = useState(user.githubUsername || "");
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [showForks, setShowForks] = useState(false);

  const load = useCallback(async (name) => {
    setBusy("load");
    setError("");
    try {
      setData(await api(`/projects/github/repos?user=${encodeURIComponent(name)}`));
    } catch (e) {
      setError(e.message);
      setData(null);
    } finally {
      setBusy("");
    }
  }, []);

  const linked = user.githubUsername;
  useEffect(() => {
    if (!linked) return;
    api(`/projects/github/repos?user=${encodeURIComponent(linked)}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [linked]);

  const save = async (e) => {
    e.preventDefault();
    setBusy("save");
    setError("");
    try {
      const d = await api("/projects/github", { method: "PUT", body: { username: username.trim() } });
      setUser(d.user);
      if (!username.trim()) setData(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const importRepo = async (r) => {
    setBusy(r.url);
    setError("");
    try {
      await onImport({
        title: r.name.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        summary: r.description || `Imported from GitHub: ${r.url}`,
        difficulty: "Intermediate",
        domain: "Web Development",
        stack: r.language || "",
        language: r.language || "",
        techTags: [r.language, ...r.topics].filter(Boolean).slice(0, 6),
        skills: [r.language, "Git", "GitHub"].filter(Boolean),
        features: [],
        estimatedHours: 20,
        milestones: POLISH,
        repoUrl: r.url,
        demoUrl: /^https?:\/\//.test(r.homepage) ? r.homepage : "",
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy("");
    }
  };

  const repos = (data?.repos || []).filter((r) => showForks || !r.fork);
  return (
    <div className="space-y-4">
      <form onSubmit={save} className="card space-y-3">
        <h2 className="font-bold text-ink-900">Your GitHub</h2>
        <p className="text-sm text-slate-600">Link your GitHub username to see your public repositories, import them into your library and fill git commands with your account.</p>
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-56 flex-1">
            <span className="sr-only">GitHub username</span>
            <span className="absolute top-1/2 left-3 -translate-y-1/2 text-sm text-slate-400">github.com/</span>
            <input className="input pl-24" placeholder="username" value={username} onChange={(e) => setUsername(e.target.value)} />
          </label>
          <LoadingButton loading={busy === "save"} loadingText="Saving..." type="submit" disabled={username.trim() === (user.githubUsername || "")}>
            {username.trim() ? "Link account" : "Unlink"}
          </LoadingButton>
          {linked && (
            <button type="button" className="btn-ghost" onClick={() => load(linked)} disabled={busy === "load"}>
              <RefreshCw className={`size-4 ${busy === "load" ? "animate-spin" : ""}`} /> Refresh
            </button>
          )}
        </div>
        <ErrorNote error={error} />
      </form>

      {data && (
        <div className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-ink-900">
              Public repositories of{" "}
              <a className="text-brand-600 underline" href={`https://github.com/${data.username}`} target="_blank" rel="noreferrer">
                {data.username}
              </a>
            </h3>
            <label className="flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={showForks} onChange={(e) => setShowForks(e.target.checked)} /> Show forks
            </label>
          </div>
          {repos.length === 0 && <p className="text-sm text-slate-500">No public repositories yet. Use the git quick start in any project to push your first one.</p>}
          <div className="divide-y divide-slate-100">
            {repos.map((r) => {
              const imported = existingUrls.has(r.url);
              return (
                <div key={r.url} className="flex flex-wrap items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <a href={r.url} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-semibold text-navy-900 hover:underline">
                      {r.name} <ExternalLink className="size-3" />
                    </a>
                    {r.description && <p className="truncate text-xs text-slate-500">{r.description}</p>}
                    <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-slate-500">
                      {r.language && <span>{r.language}</span>}
                      <span className="flex items-center gap-0.5">
                        <Star className="size-3" /> {r.stars}
                      </span>
                      <span>Updated {new Date(r.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                      {r.fork && <span className="chip bg-slate-100">fork</span>}
                    </div>
                  </div>
                  <button className="btn-ghost text-xs" disabled={imported || busy === r.url} onClick={() => importRepo(r)}>
                    <Import className="size-3.5" /> {imported ? "In your library" : busy === r.url ? "Importing..." : "Import as project"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
