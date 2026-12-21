// Reads the text out of an uploaded resume, in the browser. The file itself is never uploaded.

export async function textFromFile(file) {
  if (file.size > 5 * 1024 * 1024) throw new Error("That file is over 5 MB. Try a smaller PDF, or paste the text instead.");
  const name = file.name.toLowerCase();
  if (name.endsWith(".txt") || name.endsWith(".md") || file.type.startsWith("text/")) return file.text();
  if (!(name.endsWith(".pdf") || file.type === "application/pdf")) throw new Error("Upload a PDF or a .txt file. For a Word file, save it as PDF first.");

  const pdfjs = await import("pdfjs-dist");
  const worker = (await import("pdfjs-dist/build/pdf.worker.min.mjs?url")).default;
  pdfjs.GlobalWorkerOptions.workerSrc = worker;
  const pdf = await pdfjs.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  const pages = [];
  for (let n = 1; n <= Math.min(pdf.numPages, 6); n++) {
    const content = await (await pdf.getPage(n)).getTextContent();
    // Rebuild lines from the text positions, so headings and bullets stay on their own lines
    let line = "";
    let lastY = null;
    const lines = [];
    for (const item of content.items) {
      const y = Math.round(item.transform?.[5] ?? 0);
      if (lastY !== null && Math.abs(y - lastY) > 2) {
        lines.push(line);
        line = "";
      }
      line += item.str + (item.hasEOL ? "\n" : "");
      lastY = y;
    }
    lines.push(line);
    pages.push(lines.join("\n"));
  }
  const text = pages.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length < 80) throw new Error("This PDF has no selectable text (it may be a scanned image). Paste the text instead.");
  return text;
}

const has = (v) => (Array.isArray(v) ? v.length > 0 : !!String(v ?? "").trim());

/** Keeps what's already in the builder and fills in the rest from the imported resume. */
export function mergeResume(current, incoming) {
  const personal = { ...current.personal };
  for (const [k, v] of Object.entries(incoming.personal)) if (!has(personal[k]) && has(v)) personal[k] = v;
  const skills = [...current.skills];
  for (const s of incoming.skills) if (!skills.some((x) => x.toLowerCase() === s.toLowerCase())) skills.push(s);
  const addNew = (list, more, key) => [...list, ...more.filter((m) => !list.some((x) => (x[key] || "").toLowerCase() === (m[key] || "").toLowerCase()))];
  return {
    personal,
    skills,
    experience: addNew(current.experience, incoming.experience, "title"),
    projects: addNew(current.projects, incoming.projects, "name"),
    education: addNew(current.education, incoming.education, "degree"),
    certifications: [...current.certifications, ...incoming.certifications.filter((c) => !current.certifications.includes(c))],
  };
}

export const resumeIsEmpty = (r) => !has(r.skills) && !has(r.experience) && !has(r.projects) && !has(r.education) && !has(r.personal?.summary);
