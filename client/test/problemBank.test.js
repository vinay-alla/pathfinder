// @vitest-environment node
// The practice problem bank: every test case (visible, hidden and stress) must be correct, and
// the sandbox worker must grade, compare and report errors the way the UI expects.
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { PROBLEMS, pyName, testsFor } from "../src/lib/problemBank.js";
import { SOLUTIONS } from "./fixtures/problemSolutions.js";

describe("problem bank data", () => {
  test("ids are unique and every problem has a reference solution", () => {
    const ids = PROBLEMS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(SOLUTIONS[id], id).toBeTypeOf("function");
  });

  test.each(PROBLEMS.map((p) => [p.id, p]))("%s: reference passes every visible, hidden and stress case", (_id, p) => {
    const all = testsFor(p, true);
    expect(all.length).toBeGreaterThanOrEqual(p.tests.length + 3);
    for (const t of all)
      expect(JSON.parse(JSON.stringify(SOLUTIONS[p.id](...structuredClone(t.args)))), JSON.stringify(t.args).slice(0, 80)).toEqual(t.expected);
  });

  test("examples are the first two visible tests and contain no hidden cases", () => {
    for (const p of PROBLEMS) {
      const ex = testsFor(p, false);
      expect(ex).toHaveLength(2);
      expect(ex.some((t) => t.hidden)).toBe(false);
    }
  });

  test("stress inputs run fast with an efficient solution", () => {
    for (const p of PROBLEMS.filter((x) => x.stress)) {
      const t0 = performance.now();
      SOLUTIONS[p.id](...p.stress.args());
      expect(performance.now() - t0, p.id).toBeLessThan(500);
    }
  });

  test("Python names and starters", () => {
    expect(pyName("twoSum")).toBe("two_sum");
    expect(pyName("lengthOfLIS")).toBe("length_of_lis");
    expect(pyName("fib")).toBe("fib");
    const p = PROBLEMS.find((x) => x.id === "two-sum");
    expect(p.pyStarter).toMatch(/^def two_sum\(nums, target\):/);
  });
});

// Load the real worker file into this (node) global scope, which plays the worker's `self`,
// then talk to it like the page does. The worker swaps `console`, so restore it after each run.
function loadWorker() {
  let last;
  const src = readFileSync(new URL("../public/code-runner.worker.js", import.meta.url), "utf8");
  return (data) => {
    const saved = {
      console: globalThis.console,
      postMessage: globalThis.postMessage,
      onmessage: globalThis.onmessage,
    };
    globalThis.postMessage = (m) => (last = m);
    try {
      new Function("self", src)(globalThis);
      globalThis.onmessage({ data });
    } finally {
      Object.assign(globalThis, saved);
    }
    return last;
  };
}

describe("JavaScript sandbox worker", () => {
  const run = loadWorker();
  const tests = [
    { args: [[2, 7, 11, 15], 9], expected: [0, 1] },
    { args: [[3, 3], 6], expected: [0, 1], hidden: true },
  ];

  test("grades results with deep equality and keeps the hidden flag", () => {
    const r = run({
      code: "function twoSum(n,t){for(let i=0;i<n.length;i++)for(let j=i+1;j<n.length;j++)if(n[i]+n[j]===t)return [i,j]}",
      fn: "twoSum",
      tests,
    });
    expect(r.results.map((x) => x.pass)).toEqual([true, true]);
    expect(r.results[1].hidden).toBe(true);
  });

  test("treats -0 and 0 as equal", () => {
    const r = run({
      code: "function f(){return [-0]}",
      fn: "f",
      tests: [{ args: [], expected: [0] }],
    });
    expect(r.results[0].pass).toBe(true);
  });

  test("reports syntax errors, a missing function and thrown errors", () => {
    expect(run({ code: "function (", fn: "f", tests }).error).toMatch(/SyntaxError/);
    expect(run({ code: "const g = 1", fn: "f", tests }).error).toBe("Define a function named f");
    expect(run({ code: "function f(){ null.x }", fn: "f", tests }).results[0].output).toMatch(/TypeError/);
  });

  test("turns out-of-memory signals into a memory limit error", () => {
    const arr = run({
      code: "function f(){ return new Array(2 ** 32) }",
      fn: "f",
      tests: [{ args: [], expected: 1 }],
    });
    expect(arr.results[0].output).toMatch(/^Memory limit exceeded/);
    const rec = run({
      code: "function f(n){ return f(n + 1) }",
      fn: "f",
      tests: [{ args: [0], expected: 1 }],
    });
    expect(rec.results[0].output).toMatch(/^Memory limit exceeded/);
  });

  test("captures console output and truncates huge results", () => {
    const r = run({
      code: "function f(){ console.log('hi', {a:1}); return 'x'.repeat(5000) }",
      fn: "f",
      tests: [{ args: [], expected: "" }],
    });
    expect(r.logs).toEqual(['hi {"a":1}']);
    expect(r.results[0].output.length).toBeLessThan(2100);
  });
});

describe("server copy of the problems", () => {
  test("matches the client's problems (run `node scripts/export-problems.mjs` after changing one)", async () => {
    const { exported } = await import("../scripts/export-problems.mjs");
    const { readFileSync } = await import("node:fs");
    const server = JSON.parse(readFileSync(new URL("../../server/src/data/problems.json", import.meta.url), "utf8"));
    expect(server).toEqual(JSON.parse(JSON.stringify(exported())));
  });
});
