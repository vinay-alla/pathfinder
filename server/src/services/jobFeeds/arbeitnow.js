// Arbeitnow's public API: https://www.arbeitnow.com/blog/job-board-api (terms read 22 Dec 2026)
// - free for non-commercial use, with a link back; commercial use needs an agreement with them
// - mostly jobs in Germany, many written in German
import { getJSON } from "../http.js";
import { jobType, languageOf, line, linkTo, plain } from "./text.js";

const PAGES = 3; // 300 listings each, newest first

export const arbeitnow = {
  id: "arbeitnow",
  name: "Arbeitnow",
  homepage: "https://www.arbeitnow.com",
  about: "Jobs mainly in Germany, some of them written in German",
  minHours: 1,
  async fetch() {
    const jobs = [];
    for (let page = 1; page <= PAGES; page++) {
      let data;
      try {
        data = await getJSON("arbeitnow", `https://www.arbeitnow.com/api/job-board-api?page=${page}`);
      } catch (e) {
        if (page === 1) throw e;
        break; // keep the pages we have
      }
      if (!Array.isArray(data?.data)) throw new Error("Arbeitnow sent something unexpected");
      jobs.push(...data.data);
      if (!data.links?.next) break;
    }
    return jobs;
  },
  normalize(j) {
    const text = plain(j.description);
    return {
      sourceId: String(j.slug ?? ""),
      title: line(j.title, 160),
      company: line(j.company_name, 100),
      location: line(j.location, 100),
      remote: j.remote === true,
      type: jobType([...(j.job_types || []), j.title]),
      salaryText: "",
      salary: null,
      url: linkTo("arbeitnow.com", j.url),
      postedAt: new Date(Number(j.created_at) * 1000),
      lang: languageOf(text),
      text,
    };
  },
};
