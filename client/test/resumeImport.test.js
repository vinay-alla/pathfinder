import { describe, expect, test } from "vitest";
import { mergeResume, resumeIsEmpty } from "../src/lib/resumeImport.js";

const blank = { personal: { name: "Asha", email: "a@x.com", phone: "", summary: "" }, skills: ["React"], experience: [], projects: [{ name: "Chat app", bullets: [] }], education: [], certifications: [] };
const incoming = {
  personal: { name: "Someone Else", email: "other@x.com", phone: "98765 43210", summary: "Builds things" },
  skills: ["react", "Node.js"],
  experience: [{ title: "Intern", company: "Acme", bullets: [] }],
  projects: [{ name: "chat app", bullets: ["dup"] }, { name: "Forum", bullets: [] }],
  education: [{ degree: "B.Tech", school: "ABC" }],
  certifications: ["AWS"],
};

describe("mergeResume", () => {
  test("keeps what the student wrote and adds only what's new", () => {
    const m = mergeResume(blank, incoming);
    expect(m.personal.name).toBe("Asha");
    expect(m.personal.email).toBe("a@x.com");
    expect(m.personal.phone).toBe("98765 43210");
    expect(m.personal.summary).toBe("Builds things");
    expect(m.skills).toEqual(["React", "Node.js"]);
    expect(m.projects.map((p) => p.name)).toEqual(["Chat app", "Forum"]);
    expect(m.experience).toHaveLength(1);
    expect(m.certifications).toEqual(["AWS"]);
  });

  test("knows when the builder is still empty", () => {
    expect(resumeIsEmpty({ personal: { name: "A" }, skills: [], experience: [], projects: [], education: [], certifications: [] })).toBe(true);
    expect(resumeIsEmpty(blank)).toBe(false);
  });
});
