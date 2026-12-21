import { useState } from "react";
import { FileUp, Upload } from "lucide-react";
import Modal from "./Modal.jsx";
import { ErrorNote, LoadingButton } from "./ui.jsx";
import { api } from "../lib/api.js";
import { mergeResume, resumeIsEmpty, textFromFile } from "../lib/resumeImport.js";

const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Imports an existing resume (PDF, text file or pasted text) into the builder. */
export default function ResumeImport({ resume, onImport }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [draft, setDraft] = useState(null);

  const close = () => {
    setOpen(false);
    setText("");
    setDraft(null);
    setError("");
  };

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setBusy("file");
    try {
      setText(await textFromFile(file));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const read = async () => {
    setError("");
    setBusy("read");
    try {
      setDraft(await api("/resume/parse", { method: "POST", body: { text } }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  };

  const use = (how) => {
    onImport(how === "replace" ? draft.resume : mergeResume(resume, draft.resume));
    close();
  };

  const r = draft?.resume;
  const empty = resumeIsEmpty(resume);

  return (
    <>
      <button className="btn-ghost" onClick={() => setOpen(true)}>
        <FileUp className="size-4" /> Import resume
      </button>
      {open && (
        <Modal label="Import an existing resume" onClose={close} className="glass-strong w-full max-w-2xl space-y-4 rounded-3xl p-6">
          <div>
            <h2 className="text-xl font-bold text-ink-900">Import an existing resume</h2>
            <p className="mt-1 text-sm text-slate-600">Upload a PDF or paste the text. The file is read in your browser; only its text is sent to be sorted into sections.</p>
          </div>

          {!r ? (
            <>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink-950/15 p-5 text-sm font-semibold text-ink-700 hover:border-ink-400">
                <Upload className="size-4" />
                {busy === "file" ? "Reading the file…" : "Choose a PDF or .txt file"}
                <input type="file" accept=".pdf,.txt,application/pdf,text/plain" className="sr-only" onChange={pick} />
              </label>
              <div>
                <label className="label" htmlFor="resume-text">
                  Or paste your resume
                </label>
                <textarea id="resume-text" className="input min-h-48 font-mono text-xs" value={text} onChange={(e) => setText(e.target.value)} placeholder="Paste the whole resume here" />
              </div>
              <ErrorNote error={error} />
              <div className="flex justify-end gap-2">
                <button className="btn-ghost" onClick={close}>
                  Cancel
                </button>
                <LoadingButton loading={busy === "read"} loadingText="Reading…" disabled={text.trim().length < 80 || !!busy} onClick={read}>
                  Read resume
                </LoadingButton>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-2xl bg-ink-50 p-4 text-sm text-ink-800">
                <p className="font-semibold">{r.personal.name || "No name found"}</p>
                <p className="mt-1 text-slate-600">
                  Found {count(r.skills.length, "skill")}, {count(r.experience.length, "job")}, {count(r.projects.length, "project")}, {count(r.education.length, "education entry")} and{" "}
                  {count(r.certifications.length, "certification")}.
                </p>
                {!draft.ai && <p className="mt-2 text-xs text-slate-500">Sorted with built-in rules, not AI. Check each section after importing.</p>}
              </div>
              {r.skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {r.skills.slice(0, 24).map((s) => (
                    <span key={s} className="chip bg-ink-50 text-ink-700">
                      {s}
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <button className="btn-ghost" onClick={() => setDraft(null)}>
                  Back
                </button>
                {!empty && (
                  <button className="btn-ghost" onClick={() => use("replace")}>
                    Replace everything
                  </button>
                )}
                <button className="btn-primary" onClick={() => use(empty ? "replace" : "merge")}>
                  {empty ? "Use this resume" : "Add what's missing"}
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </>
  );
}
