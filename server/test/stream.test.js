// Streamed AI replies: the parsers, both providers, the SSE routes, and what Stop leaves behind.
import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { apiUrl, get, post, signUp, startApi, sessionHeaders } from "./harness.js";

const { partialJSON, sseData } = await import("../src/services/llm/sse.js");
const { generateJSON } = await import("../src/services/llm/index.js");
const { gemini } = await import("../src/services/llm/providers/gemini.js");
const { anthropic } = await import("../src/services/llm/providers/anthropic.js");
let user;
startApi(async () => {
  user = await signUp("Stream Sana");
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** A fetch response whose body arrives in the given pieces */
function streamed(pieces, { gap = 0, signal } = {}) {
  const enc = new TextEncoder();
  return new Response(
    new ReadableStream({
      async start(c) {
        for (const p of pieces) {
          if (signal?.aborted) return c.error(signal.reason);
          c.enqueue(enc.encode(p));
          if (gap) await sleep(gap);
        }
        c.close();
      },
    })
  );
}
const collect = async (it) => {
  const out = [];
  for await (const x of it) out.push(x);
  return out;
};

const realFetch = globalThis.fetch;
/** Stands in for the AI provider; everything else (the API under test) goes through. */
let ai = null;
globalThis.fetch = (url, opts) => (/googleapis|anthropic/.test(String(url)) ? ai(String(url), opts) : realFetch(url, opts));
after(() => {
  globalThis.fetch = realFetch;
});
const useGemini = () => {
  process.env.LLM_PROVIDER = "gemini";
  process.env.GEMINI_API_KEY = "test";
};
const offline = () => {
  process.env.LLM_PROVIDER = "none";
  delete process.env.GEMINI_API_KEY;
};
const geminiPieces = (reply, size = 12) => JSON.stringify(reply).match(new RegExp(`.{1,${size}}`, "gs")).map((text) => `data: ${JSON.stringify({ candidates: [{ content: { parts: [{ text }] } }] })}\r\n\r\n`);

/** POSTs asking for a stream and returns every event */
async function stream(path, body, token, { signal, onEvent } = {}) {
  const res = await realFetch(apiUrl() + path, {
    method: "POST",
    signal,
    headers: { "Content-Type": "application/json", Accept: "text/event-stream", ...sessionHeaders(token) },
    body: JSON.stringify(body),
  });
  if (!res.headers.get("content-type").includes("event-stream")) return { status: res.status, body: await res.json(), events: [] };
  const events = [];
  let buffer = "";
  for await (const chunk of res.body) {
    buffer += new TextDecoder().decode(chunk);
    const parts = buffer.split("\n\n");
    buffer = parts.pop();
    for (const p of parts) {
      const event = { type: /^event: (.*)$/m.exec(p)?.[1], data: JSON.parse(/^data: (.*)$/m.exec(p)?.[1] || "null"), at: Date.now() };
      events.push(event);
      onEvent?.(event);
    }
  }
  return { status: res.status, events, done: events.find((e) => e.type === "done")?.data, partials: events.filter((e) => e.type === "partial") };
}

describe("reading replies as they arrive", () => {
  test("every prefix of a reply parses without inventing anything", () => {
    const full = { followUp: 'Why "that"?\n\u00e9\\', list: ["a", "b, c"], n: 120, deep: { ok: true, none: null }, score: 7 };
    const text = "```json\n" + JSON.stringify(full) + "\n```";
    for (let i = 0; i <= text.length; i++) {
      const p = partialJSON(text.slice(0, i));
      if (p === undefined) continue;
      if (p.followUp !== undefined) assert.ok(full.followUp.startsWith(p.followUp), `at ${i}`);
      if (p.n !== undefined) assert.equal(p.n, 120, "a half-written number is held back");
      if (p.score !== undefined) assert.equal(p.score, 7);
    }
    assert.deepEqual(partialJSON(text), full);
    assert.equal(partialJSON("no json yet"), undefined);
    assert.deepEqual(partialJSON('{"a":"x\\u00'), { a: "x" });
  });

  test("server-sent events survive being cut anywhere, even inside a character", async () => {
    const bytes = new TextEncoder().encode('event: x\r\ndata: {"t":"नमस्ते"}\r\n\r\ndata: [DONE]\n\ndata: {"t":2}');
    const body = new ReadableStream({
      start(c) {
        for (const b of bytes) c.enqueue(new Uint8Array([b]));
        c.close();
      },
    });
    assert.deepEqual(await collect(sseData(new Response(body))), [{ t: "नमस्ते" }, { t: 2 }]);
  });
});

describe("providers", () => {
  test("Gemini streams text and reports errors inside the stream", async () => {
    process.env.GEMINI_API_KEY = "test";
    let asked;
    ai = async (url) => ((asked = url), streamed(geminiPieces({ a: "hello there" }, 5)));
    assert.equal((await collect(gemini.stream({ prompt: "p" }))).join(""), '{"a":"hello there"}');
    assert.match(asked, /:streamGenerateContent\?alt=sse$/);
    ai = async () => streamed(['data: {"error":{"code":503,"message":"overloaded"}}\n\n']);
    await assert.rejects(collect(gemini.stream({ prompt: "p" })), (e) => e.status === 503);
    offline();
  });

  test("Anthropic streams text, skips other blocks and reports errors inside the stream", async () => {
    let body;
    ai = async (_url, opts) => {
      body = JSON.parse(opts.body);
      return streamed([
        'event: message_start\ndata: {"type":"message_start","message":{}}\n\n',
        'event: content_block_delta\ndata: {"type":"content_block_delta","index":0,"delta":{"type":"thinking_delta","thinking":"hmm"}}\n\n',
        'event: content_block_delta\ndata: {"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"{\\"a\\":"}}\n\n',
        'event: ping\ndata: {"type":"ping"}\n\nevent: content_block_delta\ndata: {"type":"content_block_delta","index":1,"delta":{"type":"text_delta","text":"1}"}}\n\n',
        'event: message_stop\ndata: {"type":"message_stop"}\n\n',
      ]);
    };
    assert.equal((await collect(anthropic.stream({ prompt: "p" }))).join(""), '{"a":1}');
    assert.equal(body.stream, true);
    ai = async () => streamed(['event: error\ndata: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}\n\n']);
    await assert.rejects(collect(anthropic.stream({ prompt: "p" })), (e) => e.status === 529);
  });

  test("a retry starts the partial text over, and a failure ends in the labelled sample", async () => {
    const seen = [];
    const replies = [['{"a":'], ['{"a":', '"fine"}']];
    const provider = { name: "fake", async *stream() { yield* replies.shift(); } };
    const r = await generateJSON("p", () => ({ a: "sample" }), { provider, onPartial: (p) => seen.push(p) });
    assert.deepEqual(r, { a: "fine" });
    assert.ok(seen.includes(null));
    const broken = { name: "fake", async *stream() { yield '{"a":"ha'; throw Object.assign(new Error("quota"), { status: 400 }); } };
    assert.deepEqual(await generateJSON("p", () => ({ a: "sample" }), { provider: broken, onPartial() {} }), { a: "sample", _mock: true });
  });
});

describe("streamed routes", () => {
  beforeEach(offline);
  const interview = async () => (await post("/ai/interview/questions", { mode: "HR", count: 1 }, user.token)).body.id;

  test("the follow-up question arrives before the reply is finished, and scores never leak early", async () => {
    const id = await interview();
    useGemini();
    const reply = { followUp: "What would you measure first, and why does that matter?", strengths: ["Clear"], improvements: ["Add numbers"], modelAnswer: "I would...", score: 8 };
    ai = async () => streamed(geminiPieces(reply), { gap: 25 });
    const r = await stream("/ai/interview/evaluate", { id, index: 0, answer: "I led a small team" }, user.token);
    assert.ok(r.partials.length > 2, `${r.partials.length} partials`);
    assert.ok(r.partials.at(0).at < r.events.at(-1).at - 50);
    for (const p of r.partials) {
      assert.deepEqual(Object.keys(p.data).filter((k) => k !== "followUp"), []);
      assert.ok(reply.followUp.startsWith(p.data.followUp ?? ""));
    }
    assert.equal(r.done.score, 8);
    assert.equal(r.done.followUp, reply.followUp);
    assert.equal((await get(`/ai/interviews/${id}`, user.token)).body.answered, 1);
  });

  test("stopping cancels the AI call and saves nothing", async () => {
    const id = await interview();
    useGemini();
    let cancelled = false;
    ai = async (_url, { signal }) => {
      signal.addEventListener("abort", () => (cancelled = true));
      return streamed(geminiPieces({ followUp: "x".repeat(600), score: 9 }), { gap: 20, signal });
    };
    const stop = new AbortController();
    await assert.rejects(stream("/ai/interview/evaluate", { id, index: 0, answer: "Half an answer" }, user.token, { signal: stop.signal, onEvent: () => stop.abort() }));
    for (let i = 0; i < 50 && !cancelled; i++) await sleep(20);
    assert.equal(cancelled, true);
    await sleep(100);
    const saved = (await get(`/ai/interviews/${id}`, user.token)).body;
    assert.equal(saved.answered, 0);
    assert.equal(saved.mock, true, "only the offline questions made it a sample");
  });

  test("with no AI the stream is one labelled sample; bad requests stay ordinary errors", async () => {
    const r = await stream("/resume/rewrite", { bullet: "Worked on the website", role: "Web Developer" }, user.token);
    assert.equal(r.partials.length, 0);
    assert.equal(r.done.mock, true);
    const bad = await stream("/resume/rewrite", { bullet: "" }, user.token);
    assert.equal(bad.status, 400);
    assert.match(bad.body.error, /required/);
  });

  test("quota running out mid-discussion gives the sample, labelled", async () => {
    useGemini();
    ai = async () => new Response("quota", { status: 403 });
    const r = await stream("/communication/gd/turn", { topic: "AI", messages: [{ role: "user", name: "Sana", text: "I think so" }] }, user.token);
    assert.equal(r.done.mock, true);
    assert.equal(r.done.messages.length, 1);
  });

  test("a code review streams its feedback, then the score is saved once", async () => {
    useGemini();
    const reply = { feedback: "Good use of a map, and it reads well from top to bottom.", improvements: ["Handle empty input"], timeComplexity: "O(n)", spaceComplexity: "O(n)", status: "correct", score: 91 };
    ai = async () => streamed(geminiPieces(reply), { gap: 15 });
    const r = await stream("/ai/practice/evaluate", { problem: { title: "Two Sum", statement: "..." }, code: "const x = 1;", language: "JavaScript" }, user.token);
    assert.ok(r.partials.some((p) => p.data.feedback) && r.partials.every((p) => p.data.score === undefined && p.data.status === undefined));
    assert.equal(r.done.score, 91);
  });
});
