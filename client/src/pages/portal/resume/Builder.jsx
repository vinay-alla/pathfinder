import { useState } from "react";
import { ChevronDown, Plus, Trash2, X } from "lucide-react";

const BLANK = {
  experience: { title: "", company: "", start: "", end: "", bullets: [""] },
  projects: { name: "", tech: "", link: "", bullets: [""] },
  education: { degree: "", school: "", start: "", end: "", score: "" },
};

export default function Builder({ resume, onChange }) {
  const setPersonal = (k, v) => onChange({ ...resume, personal: { ...resume.personal, [k]: v } });
  const setList = (key, list) => onChange({ ...resume, [key]: list });
  const p = resume.personal;

  return (
    <div className="space-y-3">
      <Panel title="Contact details" defaultOpen>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name" value={p.name} onChange={(v) => setPersonal("name", v)} />
          <Field label="Email" value={p.email} onChange={(v) => setPersonal("email", v)} />
          <Field label="Phone" value={p.phone} onChange={(v) => setPersonal("phone", v)} placeholder="+91 98xxxxxx10" />
          <Field label="Location" value={p.location} onChange={(v) => setPersonal("location", v)} placeholder="Bengaluru, India" />
          <Field label="LinkedIn" value={p.linkedin} onChange={(v) => setPersonal("linkedin", v)} placeholder="linkedin.com/in/you" />
          <Field label="GitHub" value={p.github} onChange={(v) => setPersonal("github", v)} placeholder="github.com/you" />
        </div>
      </Panel>

      <Panel title="Professional summary">
        <textarea
          className="input h-28 resize-y"
          placeholder="2-3 lines: who you are, your core stack, and what you're looking for."
          value={p.summary}
          onChange={(e) => setPersonal("summary", e.target.value)}
        />
      </Panel>

      <Panel title={`Skills (${resume.skills.length})`}>
        <TagInput tags={resume.skills} onChange={(t) => setList("skills", t)} placeholder="Type a skill and press Enter" />
      </Panel>

      <Panel title={`Experience (${resume.experience.length})`}>
        <Repeater
          items={resume.experience}
          blank={BLANK.experience}
          onChange={(l) => setList("experience", l)}
          addLabel="Add experience / internship"
          render={(e, set) => (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Job title" value={e.title} onChange={(v) => set({ title: v })} placeholder="Software Engineering Intern" />
                <Field label="Company" value={e.company} onChange={(v) => set({ company: v })} />
                <Field label="Start" value={e.start} onChange={(v) => set({ start: v })} placeholder="May 2025" />
                <Field label="End" value={e.end} onChange={(v) => set({ end: v })} placeholder="Present" />
              </div>
              <Bullets value={e.bullets} onChange={(b) => set({ bullets: b })} />
            </>
          )}
        />
      </Panel>

      <Panel title={`Projects (${resume.projects.length})`}>
        <Repeater
          items={resume.projects}
          blank={BLANK.projects}
          onChange={(l) => setList("projects", l)}
          addLabel="Add project"
          render={(x, set) => (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Project name" value={x.name} onChange={(v) => set({ name: v })} />
                <Field label="Tech stack" value={x.tech} onChange={(v) => set({ tech: v })} placeholder="React, Node.js, MongoDB" />
                <div className="sm:col-span-2">
                  <Field label="Link" value={x.link} onChange={(v) => set({ link: v })} placeholder="github.com/you/project" />
                </div>
              </div>
              <Bullets value={x.bullets} onChange={(b) => set({ bullets: b })} />
            </>
          )}
        />
      </Panel>

      <Panel title={`Education (${resume.education.length})`}>
        <Repeater
          items={resume.education}
          blank={BLANK.education}
          onChange={(l) => setList("education", l)}
          addLabel="Add education"
          render={(e, set) => (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Degree" value={e.degree} onChange={(v) => set({ degree: v })} placeholder="B.Tech in Computer Science" />
              <Field label="College / School" value={e.school} onChange={(v) => set({ school: v })} />
              <Field label="Start" value={e.start} onChange={(v) => set({ start: v })} placeholder="2022" />
              <Field label="End" value={e.end} onChange={(v) => set({ end: v })} placeholder="2026" />
              <Field label="CGPA / %" value={e.score} onChange={(v) => set({ score: v })} placeholder="CGPA 8.9" />
            </div>
          )}
        />
      </Panel>

      <Panel title={`Certifications & achievements (${resume.certifications.length})`}>
        <TagInput tags={resume.certifications} onChange={(t) => setList("certifications", t)} placeholder="e.g. AWS Cloud Practitioner, then Enter" />
      </Panel>
    </div>
  );
}

function Panel({ title, children, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="card p-0">
      <button className="flex w-full items-center justify-between px-5 py-4 text-left font-semibold text-aubergine-900" onClick={() => setOpen(!open)}>
        {title}
        <ChevronDown className={`size-4 text-slate-500 transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="border-t border-slate-100 p-5">{children}</div>}
    </div>
  );
}

function Field({ label, value, onChange, placeholder }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input className="input" value={value || ""} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function Repeater({ items, blank, onChange, render, addLabel }) {
  return (
    <div className="space-y-4">
      {items.map((item, i) => (
        <div key={i} className="relative rounded-xl border border-aubergine-950/10 p-4">
          <button
            className="absolute top-3 right-3 rounded-lg p-1 text-slate-500 hover:bg-red-50 hover:text-red-600"
            onClick={() => onChange(items.filter((_, j) => j !== i))}
            aria-label="Remove"
          >
            <Trash2 className="size-4" />
          </button>
          <div className="pr-8">{render(item, (patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))))}</div>
        </div>
      ))}
      <button className="btn-ghost w-full border-dashed" onClick={() => onChange([...items, structuredClone(blank)])}>
        <Plus className="size-4" /> {addLabel}
      </button>
    </div>
  );
}

function Bullets({ value, onChange }) {
  return (
    <label className="mt-3 block">
      <span className="label">Bullet points (one per line)</span>
      <textarea
        className="input h-28 resize-y"
        placeholder={"Built a REST API with Node.js serving 2,000+ daily requests\nReduced page load time by 40% by lazy-loading images"}
        value={(value || []).join("\n")}
        onChange={(e) => onChange(e.target.value.split("\n"))}
      />
    </label>
  );
}

function TagInput({ tags, onChange, placeholder }) {
  const [text, setText] = useState("");
  const add = () => {
    const parts = text.split(",").map((s) => s.trim()).filter(Boolean);
    const next = [...tags];
    for (const s of parts) if (!next.some((t) => t.toLowerCase() === s.toLowerCase())) next.push(s);
    onChange(next);
    setText("");
  };
  return (
    <div>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {tags.map((t) => (
          <span key={t} className="chip gap-1 bg-aubergine-50 py-1 text-aubergine-700">
            {t}
            <button onClick={() => onChange(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`}>
              <X className="size-3" />
            </button>
          </span>
        ))}
      </div>
      <input
        className="input"
        value={text}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add();
          }
        }}
        onBlur={() => text.trim() && add()}
      />
      <p className="mt-1 text-[11px] text-slate-500">Press Enter or comma to add. Paste a comma-separated list to add many.</p>
    </div>
  );
}
