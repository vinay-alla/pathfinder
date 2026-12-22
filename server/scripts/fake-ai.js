// A stand-in for Gemini in end-to-end tests: replies slowly, a few characters at a time.
// Off until a test calls POST /__e2e/ai { reply }, so every other flow keeps the offline samples.
import http from "node:http";

let reply = null;
const realFetch = globalThis.fetch;
globalThis.fetch = (url, opts) => {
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

/** Wraps the app with the test-only switch. */
export function withFakeAI(app) {
  return http.createServer(async (req, res) => {
    if (req.url !== "/__e2e/ai") return app(req, res);
    let body = "";
    for await (const c of req) body += c;
    reply = JSON.parse(body || "{}").reply || null;
    process.env.LLM_PROVIDER = reply ? "gemini" : "none";
    process.env.GEMINI_API_KEY = reply ? "fake" : "";
    res.end("ok");
  });
}
