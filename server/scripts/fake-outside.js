// A stand-in for Gemini in end-to-end tests: replies slowly, a few characters at a time.
// Off until a test calls POST /__e2e/ai { reply }, so every other flow keeps the offline samples.
// Also stands in for the job sites; POST /__e2e/feeds { on } switches those.
import http from "node:http";
import ExternalJob from "../src/models/ExternalJob.js";
import FeedRun from "../src/models/FeedRun.js";
import { clearMarketCache, refreshFeeds } from "../src/services/jobFeeds/index.js";
import { arbeitnowReply, remotiveReply } from "../test/fixtures/feeds.js";

let reply = null;
const realFetch = globalThis.fetch;
globalThis.fetch = (url, opts) => {
  if (String(url).startsWith("https://remotive.com/")) return Promise.resolve(Response.json(remotiveReply()));
  if (String(url).startsWith("https://www.arbeitnow.com/")) return Promise.resolve(Response.json(arbeitnowReply()));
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
  if (on) await refreshFeeds();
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
    reply = JSON.parse(body || "{}").reply || null;
    process.env.LLM_PROVIDER = reply ? "gemini" : "none";
    process.env.GEMINI_API_KEY = reply ? "fake" : "";
    res.end("ok");
  });
}
