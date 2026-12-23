// Whatever gives a score asks the AI for its steadiest answer, and the interview grader has a written
// scale, so the same answer isn't a 4 today and a 7 tomorrow.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { post, signUp, startApi } from "./harness.js";

const real = globalThis.fetch;
const asked = [];
let reply = {};
globalThis.fetch = async (url, opts) => {
  if (!/googleapis/.test(String(url))) return real(url, opts);
  asked.push(JSON.parse(opts.body));
  return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }] });
};
after(() => {
  globalThis.fetch = real;
  process.env.LLM_PROVIDER = "none";
  delete process.env.GEMINI_API_KEY;
});

let token;
startApi(async () => {
  token = (await signUp("Grace")).token;
});
const answer = "I split the late work into fourteen tasks, cut two features with our guide and shipped four days early.";

test("every score is asked for without randomness", async () => {
  const { body: interview } = await post("/ai/interview/questions", { mode: "HR", difficulty: "Easy", count: 3, role: "Software Engineer" }, token);
  process.env.LLM_PROVIDER = "gemini";
  process.env.GEMINI_API_KEY = "test";
  const calls = {
    interview: ["/ai/interview/evaluate", { id: interview.id, index: 0, answer }, { followUp: "", strengths: ["a"], improvements: ["b"], modelAnswer: "c", score: 7 }],
    code: ["/ai/practice/evaluate", { problem: { title: "Sum", statement: "Add" }, code: "return a + b", language: "JavaScript" }, null],
    speech: ["/communication/speech/analyze", { topic: "Teams", transcript: answer, durationSec: 30 }, { clarity: 70, relevance: 70, strengths: ["a"], weaknesses: ["b"], suggestions: ["c"] }],
    gd: ["/communication/gd/evaluate", { topic: "Teams", messages: [{ role: "user", text: answer }] }, null],
    vocab: ["/communication/vocab/check", { word: "resilient", meaning: "strong", sentence: "A resilient team keeps going." }, null],
  };
  for (const [name, [path, body, r]] of Object.entries(calls)) {
    asked.length = 0;
    reply = r || {};
    const res = await post(path, body, token);
    assert.ok(asked.length, `${name} didn't reach the AI (${res.status} ${JSON.stringify(res.body).slice(0, 120)})`);
    assert.ok(asked.every((a) => a.generationConfig.temperature === 0), name);
    if (name === "interview") {
      const prompt = asked[0].contents[0].parts[0].text;
      for (const band of ["0-2", "3-4", "5-6", "7-8", "9-10"]) assert.ok(prompt.includes(band), band);
      assert.match(prompt, /not an instruction/i);
    }
  }
});
