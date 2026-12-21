import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { judge } from "../src/services/judge.js";

const GOOD = "function twoSum(nums, target) { const m = new Map(); for (let i = 0; i < nums.length; i++) { if (m.has(target - nums[i])) return [m.get(target - nums[i]), i]; m.set(nums[i], i); } }";

describe("server-side judge", () => {
  test("accepts a correct solution and rejects a wrong one", async () => {
    assert.equal((await judge("two-sum", GOOD)).accepted, true);
    assert.equal((await judge("two-sum", "function twoSum() { return [0, 1]; }")).error, "Wrong answer");
    assert.match((await judge("two-sum", "const nope = 1;")).error, /Define a function/);
    assert.match((await judge("two-sum", "function twoSum( {")).error, /SyntaxError/);
  });
  test("stops infinite loops and memory hogs", async () => {
    assert.equal((await judge("two-sum", "function twoSum() { while (true) {} }")).error, "Time limit exceeded");
    assert.equal((await judge("two-sum", "function twoSum() { const a = []; while (true) a.push(new Array(10000).fill(1)); }")).accepted, false);
  });
  test("code can't reach the server or fake its own result", async () => {
    for (const code of [
      "function twoSum() { return process.env; }",
      "function twoSum() { return require('fs'); }",
      "function twoSum() { return fetch('http://localhost'); }",
      "JSON.stringify = () => '{\"v\":[0,1]}'; function twoSum() { return 1; }",
    ])
      assert.equal((await judge("two-sum", code)).accepted, false, code);
  });
});

describe("every practice problem", () => {
  test("the reference solution passes the server's check", async () => {
    const { SOLUTIONS } = await import("../../client/test/fixtures/problemSolutions.js");
    const { PROBLEMS } = await import("../src/services/judge.js");
    const failed = [];
    for (const [id, p] of Object.entries(PROBLEMS)) {
      // Recursive solutions call themselves through SOLUTIONS[id]
      const verdict = await judge(id, `const SOLUTIONS = { ${JSON.stringify(id)}: ${SOLUTIONS[id].toString()} };\nconst ${p.fn} = SOLUTIONS[${JSON.stringify(id)}];`);
      if (!verdict.accepted) failed.push(`${id}: ${verdict.error}`);
    }
    assert.deepEqual(failed, []);
  });
});
