import { useCallback, useEffect, useRef, useState } from "react";
import ResumeImport from "../../components/ResumeImport.jsx";
import { createPortal } from "react-dom";
import { Building2, Check, Download, FileText, Loader2, ScanSearch, Wand2 } from "lucide-react";
import { api, post } from "../../lib/api.js";
import { useAuth } from "../../lib/auth.jsx";
import { PageHeader, Waiting } from "../../components/ui.jsx";
import VisibilityToggle from "../../components/VisibilityToggle.jsx";
import Builder from "./resume/Builder.jsx";
import ResumePreview from "./resume/ResumePreview.jsx";
import AtsInsights from "./resume/AtsInsights.jsx";
import Rewriter from "./resume/Rewriter.jsx";
import CompanyReadiness from "./resume/CompanyReadiness.jsx";

const TABS = [
  ["builder", "Resume Builder", FileText],
  ["ats", "ATS Insights", ScanSearch],
  ["rewriter", "AI Rewriter", Wand2],
  ["company", "Company Readiness", Building2],
];

export default function Resume() {
  const { user } = useAuth();
  const [tab, setTab] = useState("builder");
  const [resume, setResume] = useState(null);
  const [ats, setAts] = useState(null);
  const [roles, setRoles] = useState([]);
  const [role, setRole] = useState(user.targetRole || "Software Engineer");
  const [jd, setJd] = useState("");
  const [save, setSave] = useState("saved"); // saved | saving | error
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState("");
  const timer = useRef();
  const lastSaved = useRef(null);
  const pending = useRef(null);

  const load = useCallback(() => {
    api("/resume")
      .then((d) => {
        lastSaved.current = JSON.stringify(d.resume);
        setResume(d.resume);
        setAts(d.ats);
        setRoles(d.roles);
        if (d.ats?.role) setRole(d.ats.role);
      })
      .catch((e) => setLoadError(e.message));
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  // Debounced auto-save on every edit
  useEffect(() => {
    const json = JSON.stringify(resume);
    if (!resume) return;
    if (json === lastSaved.current) {
      pending.current = null;
      return setSave("saved");
    }
    setSave("saving");
    clearTimeout(timer.current);
    pending.current = resume;
    timer.current = setTimeout(() => {
      pending.current = null;
      api("/resume", { method: "PUT", body: { resume } })
        .then(() => {
          lastSaved.current = json;
          setSave("saved");
        })
        .catch(() => setSave("error"));
    }, 800);
    return () => clearTimeout(timer.current);
  }, [resume]);

  // Leaving the page or closing the tab saves whatever the timer hadn't got to yet
  useEffect(() => {
    const flush = () => {
      if (!pending.current) return;
      const body = { resume: pending.current };
      pending.current = null;
      api("/resume", { method: "PUT", body, keepalive: true }).catch(() => {});
    };
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const scan = async () => {
    setScanning(true);
    setError("");
    try {
      setAts(await post("/resume/score", { resume, role, jobDescription: jd }));
    } catch (e) {
      setError(e.message);
    } finally {
      setScanning(false);
    }
  };

  const addSkill = (k) => setResume((r) => (r.skills.some((s) => s.toLowerCase() === k.toLowerCase()) ? r : { ...r, skills: [...r.skills, k] }));

  const replaceBullet = (b, text) =>
    setResume((r) => ({
      ...r,
      [b.section]: r[b.section].map((x, i) => (i === b.item ? { ...x, bullets: x.bullets.map((t, j) => (j === b.index ? text : t)) } : x)),
    }));

  if (!resume) return <Waiting error={loadError} onRetry={() => (setLoadError(""), load())} />;

  return (
    <div className="space-y-6">
      <PageHeader
        tag="ATS Resume"
        title="ATS Resume Studio"
        subtitle="Build an ATS-friendly resume, check it against real job keywords, and rewrite weak bullets with AI."
        right={
          <div className="flex flex-wrap items-center gap-3">
            <SaveState state={save} />
            <ResumeImport resume={resume} onImport={setResume} />
            <button className="btn-primary" onClick={() => window.print()}>
              <Download className="size-4" /> Download PDF
            </button>
          </div>
        }
      />

      <VisibilityToggle />

      <div className="glass flex flex-wrap gap-1 rounded-3xl p-1 sm:rounded-full">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} className={`pill-tab ${tab === id ? "pill-tab-active" : ""}`} onClick={() => setTab(id)}>
            <Icon className="size-4" /> {label}
            {id === "ats" && ats && <span className={`chip ml-1 ${tab === id ? "bg-white/20" : "bg-ink-50 text-ink-700"}`}>{ats.score}</span>}
          </button>
        ))}
      </div>

      {tab === "builder" && (
        <div className="grid gap-6 xl:grid-cols-2">
          <Builder resume={resume} onChange={setResume} />
          <div className="xl:sticky xl:top-24 xl:self-start">
            <div className="label">Live preview</div>
            <div className="max-h-[calc(100vh-9rem)] overflow-auto rounded-2xl border border-ink-950/10 shadow-sm">
              <ResumePreview resume={resume} />
            </div>
          </div>
        </div>
      )}

      {tab === "ats" && (
        <AtsInsights
          ats={ats}
          roles={roles}
          role={role}
          setRole={setRole}
          jd={jd}
          setJd={setJd}
          onScan={scan}
          scanning={scanning}
          error={error}
          onAddSkill={addSkill}
          skills={resume.skills}
        />
      )}

      {tab === "rewriter" && <Rewriter resume={resume} role={role} onReplace={replaceBullet} />}
      {tab === "company" && <CompanyReadiness />}

      {/* Only this copy is printed (see index.css) */}
      {createPortal(
        <div className="print-only">
          <ResumePreview resume={resume} />
        </div>,
        document.body
      )}
    </div>
  );
}

function SaveState({ state }) {
  if (state === "saving")
    return (
      <span className="flex items-center gap-1 text-xs text-slate-500">
        <Loader2 className="size-3.5 animate-spin" /> Saving...
      </span>
    );
  if (state === "error") return <span className="text-xs text-red-700">Not saved</span>;
  return (
    <span className="flex items-center gap-1 text-xs text-emerald-700">
      <Check className="size-3.5" /> Saved
    </span>
  );
}
