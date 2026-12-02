// Unit tests for the LLM layer: provider choice, response validation, repair retries and the
// guarantee that every built-in sample response satisfies its own schema.
import { after, beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { activeProvider, extractJSON, generateJSON, llmStats, resetLlmStats } from "../src/services/llm/index.js";
import { schemaFrom, validate } from "../src/services/llm/schema.js";
import * as P from "../src/services/prompts.js";
import * as C from "../src/services/communication.js";
import { recommendPrompt } from "../src/services/projects.js";
import { scoreResume, ROLE_KEYWORDS } from "../src/services/ats.js";

/** A provider that replays canned replies (strings, or errors to throw) and records prompts. */
function fake(replies) {
  const prompts = [];
  return {
    name: "fake",
    model: () => "fake-1",
    configured: () => true,
    prompts,
    async complete({ prompt }) {
      prompts.push(prompt);
      const r = replies.shift();
      if (r instanceof Error) throw r;
      return typeof r === "string" ? r : JSON.stringify(r);
    },
  };
}
const sample = () => ({ score: 50, feedback: "sample", improvements: ["a"], detail: { level: "x" } });

describe("provider selection", () => {
  const saved = { ...process.env };
  beforeEach(() => {
    for (const k of ["LLM_PROVIDER", "GEMINI_API_KEY", "ANTHROPIC_API_KEY"]) delete process.env[k];
  });
  test("offline when no key is set", () => assert.equal(activeProvider(), null));
  test("auto-picks whichever key exists", () => {
    process.env.ANTHROPIC_API_KEY = "k";
    assert.equal(activeProvider().name, "anthropic");
    process.env.GEMINI_API_KEY = "k";
    assert.equal(activeProvider().name, "gemini");
  });
  test("LLM_PROVIDER forces a provider or offline", () => {
    process.env.GEMINI_API_KEY = "k";
    process.env.ANTHROPIC_API_KEY = "k";
    process.env.LLM_PROVIDER = "anthropic";
    assert.equal(activeProvider().name, "anthropic");
    process.env.LLM_PROVIDER = "none";
    assert.equal(activeProvider(), null);
    process.env.LLM_PROVIDER = "openai";
    assert.throws(() => activeProvider(), /Unknown LLM_PROVIDER/);
  });
  test("offline returns the sample, marked as mock", async () => {
    assert.deepEqual(await generateJSON("p", sample), { ...sample(), _mock: true });
  });
  after(() => Object.assign(process.env, saved));
});

describe("validation, retry and fallback", () => {
  beforeEach(resetLlmStats);

  test("valid reply passes and numeric strings are coerced", async () => {
    const p = fake([{ score: "87", feedback: "good", improvements: ["x", "y"], detail: { level: "hi" }, extra: 1 }]);
    const r = await generateJSON("grade this", sample, { provider: p });
    assert.equal(r.score, 87);
    assert.equal(r.extra, 1, "extra keys are kept");
    assert.equal(r._mock, undefined);
    assert.equal(p.prompts.length, 1);
  });

  test("invalid reply is retried with the validation errors, then accepted", async () => {
    const p = fake([{ score: "high", improvements: "x" }, { score: 70, feedback: "ok", improvements: [], detail: { level: "mid" } }]);
    const r = await generateJSON("grade this", sample, { provider: p });
    assert.equal(r.score, 70);
    assert.equal(p.prompts.length, 2);
    assert.match(p.prompts[1], /did not match the required JSON shape/);
    assert.match(p.prompts[1], /\$\.score: expected number/);
    assert.match(p.prompts[1], /missing "feedback"/);
    assert.deepEqual({ retries: llmStats().retries, invalid: llmStats().invalid, ok: llmStats().ok }, { retries: 1, invalid: 1, ok: 1 });
  });

  test("non-JSON and fenced replies", async () => {
    const good = { score: 1, feedback: "f", improvements: [], detail: { level: "l" } };
    assert.equal((await generateJSON("p", sample, { provider: fake(["Sure! " + JSON.stringify(good) + " Hope this helps"]) })).feedback, "f");
    assert.equal((await generateJSON("p", sample, { provider: fake(["```json\n" + JSON.stringify(good) + "\n```"]) })).score, 1);
    const p = fake(["I can't do that", good]);
    assert.equal((await generateJSON("p", sample, { provider: p })).score, 1);
    assert.match(p.prompts[1], /not valid JSON/);
  });

  test("persistently invalid replies fall back to the sample", async () => {
    const r = await generateJSON("p", sample, { provider: fake([{ nope: 1 }, { nope: 2 }]) });
    assert.equal(r._mock, true);
    assert.equal(r.feedback, "sample");
    assert.equal(llmStats().fallbacks, 1);
  });

  test("auth errors are not retried; rate limits are", async () => {
    const auth = fake([Object.assign(new Error("401"), { status: 401 }), sample()]);
    assert.equal((await generateJSON("p", sample, { provider: auth }))._mock, true);
    assert.equal(auth.prompts.length, 1);
    const limited = fake([Object.assign(new Error("429"), { status: 429 }), { score: 9, feedback: "f", improvements: [], detail: { level: "l" } }]);
    assert.equal((await generateJSON("p", sample, { provider: limited })).score, 9);
    assert.equal(limited.prompts.length, 2);
  });

  test("extractJSON handles arrays and rejects prose", () => {
    assert.deepEqual(extractJSON("[1,2]"), [1, 2]);
    assert.throws(() => extractJSON("no json here"));
  });
});

describe("every AI feature's sample satisfies its own schema", () => {
  const report = scoreResume({ personal: {}, skills: [], experience: [], projects: [], education: [] }, ROLE_KEYWORDS["Software Engineer"]);
  const msgs = [{ speaker: "Asha", text: "I think AI helps" }];
  const builders = {
    skillGap: P.skillGap({ role: "Software Engineer", company: "Google", level: "beginner", resumeText: "" }),
    roadmap: P.roadmap({ role: "Software Engineer", level: "beginner", hours: 2 }),
    codingSet: P.codingSet({ topic: "Arrays", language: "JavaScript", difficulty: "Beginner", count: 3 }),
    evaluateCode: P.evaluateCode({ problem: { title: "Two Sum", statement: "s" }, code: "x", language: "JavaScript" }),
    mcqSet: P.mcqSet({ topic: "Arrays", language: "JavaScript", difficulty: "Beginner", count: 5 }),
    interviewQuestions: P.interviewQuestions({ mode: "HR", difficulty: "Medium", count: 3, role: "Software Engineer", resumeText: "" }),
    evaluateAnswer: P.evaluateAnswer({ question: "Tell me about yourself", answer: "I am a student", mode: "HR", role: "Software Engineer" }),
    jdKeywords: P.jdKeywords({ jobDescription: "We need React and Node", role: "Frontend Developer" }),
    resumeSuggestions: P.resumeSuggestions({ role: "Software Engineer", report }),
    rewriteBullet: P.rewriteBullet({ bullet: "worked on a website", role: "Software Engineer", context: "" }),
    lesson: P.lesson({ topic: "Arrays", stage: "Foundations", role: "Software Engineer", level: "beginner" }),
    recommendProjects: recommendPrompt({ stack: "MERN Stack", language: "JavaScript", domain: "Education", difficulty: "Beginner", keywords: "", role: "Software Engineer" }),
    speechTopic: C.topicPrompt("Technology"),
    speechFeedback: C.speechFeedback({ topic: "AI", transcript: "AI is useful", m: C.speechMetrics("AI is useful because it helps", 60) }),
    gdOpening: C.gdOpening("Is AI good?"),
    gdTurn: C.gdTurn({ topic: "Is AI good?", messages: msgs, userName: "Asha" }),
    gdEvaluate: C.gdEvaluate({ topic: "Is AI good?", messages: msgs, userName: "Asha" }),
    vocabDaily: C.vocabDailyPrompt("beginner", "Software Engineer"),
    vocabCheck: C.vocabCheck({ word: "concise", meaning: "brief", sentence: "Be concise." }),
  };
  for (const [name, b] of Object.entries(builders)) {
    test(name, () => {
      assert.equal(typeof b.prompt, "string");
      const s = b.fallback();
      const v = validate(structuredClone(s), schemaFrom(s));
      assert.deepEqual(v.errors, []);
    });
  }
});
