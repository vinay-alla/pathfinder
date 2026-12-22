// A stand-in for Gemini in end-to-end tests: replies slowly, a few characters at a time.
// Off until a test calls POST /__e2e/ai { reply }, so every other flow keeps the offline samples.
// Also stands in for the job sites; POST /__e2e/feeds { on } switches those.
import http from "node:http";
import ExternalJob from "../src/models/ExternalJob.js";
import FeedRun from "../src/models/FeedRun.js";
import { clearMarketCache, refreshFeeds } from "../src/services/jobFeeds/index.js";
import SkillDemand from "../src/models/SkillDemand.js";
import { addDays, dayOf } from "../src/services/day.js";
import { clearDemandCache } from "../src/services/skillDemand.js";
import { arbeitnowReply, remotiveReply } from "../test/fixtures/feeds.js";

let reply = null;
let githubBio = "";
function github(url) {
  const now = new Date().toISOString();
  if (url.includes("/repos")) return [{ fork: false, size: 9, language: "TypeScript", stargazers_count: 1, pushed_at: now }, { fork: false, size: 9, language: "Python", stargazers_count: 0, pushed_at: now }];
  if (url.includes("/events")) return [{ type: "PushEvent", created_at: now }];
  return { id: 9001, login: "e2e-student", bio: githubBio };
}
const realFetch = globalThis.fetch;
globalThis.fetch = (url, opts) => {
  if (String(url).startsWith("https://remotive.com/")) return Promise.resolve(Response.json(remotiveReply()));
  if (String(url).startsWith("https://www.arbeitnow.com/")) return Promise.resolve(Response.json(arbeitnowReply()));
  if (String(url).startsWith("https://api.github.com/")) return Promise.resolve(Response.json(github(String(url))));
  if (!String(url).startsWith("https://generativelanguage.googleapis.com/")) return realFetch(url, opts);
  const pieces = JSON.stringify(reply).match(/.{1,8}/gs);
  const enc = new TextEncoder();
  const body = new ReadableStream({
    async start(c) {
      for (const text of pieces) {
        if (opts.signal?.aborted) return c.error(opts.signal.reason);
        c.enqueue(enc.encode(`data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\n\n`));
        await new Promise((r) => setTimeout(r, 120));
      }
      c.close();
    },
  });
  return Promise.resolve(new Response(body));
};

export async function setFeeds(on) {
  process.env.JOB_FEEDS = on ? "remotive,arbeitnow" : "none";
  await Promise.all([ExternalJob.deleteMany(), FeedRun.deleteMany()]);
  clearMarketCache();
  await SkillDemand.deleteMany();
  clearDemandCache();
  if (!on) return;
  await refreshFeeds();
  const snapshot = (day, sql) => ({
    day,
    role: "Data Analyst",
    listings: 40,
    sources: ["remotive", "arbeitnow"],
    skills: [["SQL", sql], ["Python", 50], ["Power BI", 30], ["Excel", 20]].map(([skill, share]) => ({ skill, share, n: (share * 40) / 100 })),
    companies: [{ name: "Nordwerk GmbH", n: 4 }],
    locations: [{ name: "Remote", n: 22 }, { name: "Berlin", n: 9 }],
    at: new Date(),
  });
  await SkillDemand.create([snapshot(addDays(dayOf(), -7), 50), snapshot(dayOf(), 60)]);
}

/** Wraps the app with the test-only switches. */
export function withFakeOutside(app) {
  return http.createServer(async (req, res) => {
    if (!req.url.startsWith("/__e2e/")) return app(req, res);
    let body = "";
    for await (const c of req) body += c;
    if (req.url === "/__e2e/feeds") {
      await setFeeds(JSON.parse(body).on);
      return res.end("ok");
    }
    if (req.url === "/__e2e/github") {
      githubBio = JSON.parse(body).bio;
      return res.end("ok");
    }
    reply = JSON.parse(body || "{}").reply || null;
    process.env.LLM_PROVIDER = reply ? "gemini" : "none";
    process.env.GEMINI_API_KEY = reply ? "fake" : "";
    res.end("ok");
  });
}
