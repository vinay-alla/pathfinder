// Remotive's public API: https://github.com/remotive-com/remote-jobs-api (terms read 22 Dec 2026)
// - name Remotive as the source and link to the listing on remotive.com
// - about 4 requests a day at most, and never more than 2 a minute
// - don't pass listings on to other job sites, and don't hide them behind a sign-up
import { getJSON } from "../http.js";
import { jobType, languageOf, line, linkTo, plain, salaryRange } from "./text.js";

export const remotive = {
  id: "remotive",
  name: "Remotive",
  homepage: "https://remotive.com",
  about: "Remote jobs worldwide, published here 24 hours after Remotive lists them",
  minHours: 5.5,
  complete: true, // one call returns every open listing, so anything missing has closed
  async fetch() {
    const data = await getJSON("remotive", "https://remotive.com/api/remote-jobs", { retries: 1 });
    if (!Array.isArray(data?.jobs)) throw new Error("Remotive sent something unexpected");
    return data.jobs;
  },
  normalize(j) {
    const text = plain(j.description);
    return {
      sourceId: String(j.id ?? ""),
      title: line(j.title, 160),
      company: line(j.company_name, 100),
      location: line(j.candidate_required_location, 100) || "Remote",
      remote: true,
      type: jobType(j.job_type || ""),
      salaryText: line(j.salary, 60),
      salary: salaryRange(j.salary),
      url: linkTo("remotive.com", j.url),
      postedAt: new Date(`${j.publication_date}Z`),
      lang: languageOf(text),
      text,
    };
  },
};
