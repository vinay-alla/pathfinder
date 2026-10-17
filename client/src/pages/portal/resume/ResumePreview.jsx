// Single-column, ATS-friendly layout: plain text, standard headings, no tables or icons.
export default function ResumePreview({ resume: r }) {
  const p = r.personal || {};
  const contact = [p.email, p.phone, p.location, p.linkedin, p.github].filter(Boolean);
  const bullets = (list = []) => list.filter((b) => b?.trim());

  return (
    <div id="resume-print" className="bg-white px-8 py-7 font-serif text-[12.5px] leading-snug text-black">
      <h1 className="text-center text-2xl font-bold tracking-wide">{p.name || "Your Name"}</h1>
      {contact.length > 0 && <p className="mt-1 text-center text-[11.5px]">{contact.join("  |  ")}</p>}

      {p.summary && (
        <Section title="Professional Summary">
          <p>{p.summary}</p>
        </Section>
      )}

      {r.skills?.length > 0 && (
        <Section title="Technical Skills">
          <p>{r.skills.join(" • ")}</p>
        </Section>
      )}

      {r.experience?.length > 0 && (
        <Section title="Work Experience">
          {r.experience.map((e, i) => (
            <div key={i} className="mb-2">
              <div className="flex justify-between gap-4">
                <b>
                  {e.title}
                  {e.company && `, ${e.company}`}
                </b>
                <span className="shrink-0">{[e.start, e.end].filter(Boolean).join(" – ")}</span>
              </div>
              <ul className="mt-0.5 list-disc pl-5">
                {bullets(e.bullets).map((b, j) => <li key={j}>{b}</li>)}
              </ul>
            </div>
          ))}
        </Section>
      )}

      {r.projects?.length > 0 && (
        <Section title="Projects">
          {r.projects.map((x, i) => (
            <div key={i} className="mb-2">
              <div className="flex justify-between gap-4">
                <span>
                  <b>{x.name}</b>
                  {x.tech && <i> | {x.tech}</i>}
                </span>
                {x.link && <span className="shrink-0">{x.link}</span>}
              </div>
              <ul className="mt-0.5 list-disc pl-5">
                {bullets(x.bullets).map((b, j) => <li key={j}>{b}</li>)}
              </ul>
            </div>
          ))}
        </Section>
      )}

      {r.education?.length > 0 && (
        <Section title="Education">
          {r.education.map((e, i) => (
            <div key={i} className="flex justify-between gap-4">
              <span>
                <b>{e.degree}</b>
                {e.school && `, ${e.school}`}
                {e.score && ` (${e.score})`}
              </span>
              <span className="shrink-0">{[e.start, e.end].filter(Boolean).join(" – ")}</span>
            </div>
          ))}
        </Section>
      )}

      {r.certifications?.length > 0 && (
        <Section title="Certifications & Achievements">
          <ul className="list-disc pl-5">
            {r.certifications.map((c, i) => <li key={i}>{c}</li>)}
          </ul>
        </Section>
      )}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="mt-3">
      <h2 className="mb-1 border-b border-black text-[13px] font-bold tracking-wider uppercase">{title}</h2>
      {children}
    </section>
  );
}
