// The Python judge: right answers, limits, and what hostile code can reach.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { PROBLEMS, judgePython } from "../src/services/judge.js";

const GOOD = `def two_sum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        if target - n in seen:
            return [seen[target - n], i]
        seen[n] = i`;
const run = (code, opts) => judgePython("two-sum", code, opts);

describe("server-side Python judge", () => {
  test("accepts a correct solution and explains a wrong one", async () => {
    assert.deepEqual(await run(GOOD), { passed: PROBLEMS["two-sum"].tests.length, total: PROBLEMS["two-sum"].tests.length, accepted: true, error: "" });
    assert.equal((await run("def two_sum(a, b): return [0, 1]")).error, "Wrong answer");
    assert.match((await run("nope = 1")).error, /Define a function named two_sum/);
    assert.match((await run("def two_sum(")).error, /SyntaxError/);
  });
  test("stops endless loops and runaway memory", async () => {
    assert.equal((await run("def two_sum(a, b):\n    while True: pass", { runMs: 1500 })).error, "Time limit exceeded");
    const memory = await run("def two_sum(a, b):\n    x = [0]\n    while True: x = x * 2");
    assert.equal(memory.accepted, false);
    assert.match(memory.error, /MemoryError|ran out of memory/);
  });
  test("tuples, booleans and None compare like their JSON values", async () => {
    assert.equal((await run(GOOD.replace("return [seen[target - n], i]", "return (seen[target - n], i)"))).accepted, true);
    assert.equal((await judgePython("valid-anagram", "def is_anagram(s, t): return sorted(s) == sorted(t)")).accepted, true);
    assert.equal((await run("def two_sum(a, b): return None")).error, "Wrong answer");
  });
});

describe("hostile Python", () => {
  // Gets back to the JavaScript around Python, then raises whatever `js` returned
  const viaJs = (js) => `
import sys
def two_sum(a, b):
    for m in list(sys.modules):
        if sys.modules[m] is None: del sys.modules[m]
    import pyodide_js
    raise Exception("GOT " + str(pyodide_js.constructor.constructor(${JSON.stringify(`return String(${js})`)})()))`;

  test("sees no files, environment or network of the server", async () => {
    let hits = 0;
    const server = http.createServer((_req, res) => res.end(String(hits++))).listen(0);
    const { port } = server.address();
    try {
      for (const code of [
        "def two_sum(a, b):\n    raise Exception('GOT ' + open('/etc/passwd').read())",
        `import socket\ndef two_sum(a, b):\n    socket.create_connection(('127.0.0.1', ${port}))\n    raise Exception('GOT')`,
        "import js\ndef two_sum(a, b):\n    raise Exception('GOT ' + str(js.process))",
        "import subprocess\ndef two_sum(a, b):\n    raise Exception('GOT ' + str(subprocess.run(['node', '-v'])))",
      ])
        assert.doesNotMatch((await run(code)).error, /GOT/, code);
      const env = await run("import os\ndef two_sum(a, b):\n    raise Exception(' '.join(os.environ))");
      assert.doesNotMatch(env.error, /JWT|MONGO|SECRET|KEY/);
      assert.equal(hits, 0);
    } finally {
      server.close();
    }
  });
  test("even with JavaScript in hand, there is no process, network or module loader", async () => {
    const r = await run(viaJs("[typeof process, typeof require, typeof fetch, typeof WebSocket, typeof Worker].join()"));
    assert.equal(r.error, "Exception: GOT undefined,undefined,undefined,undefined,undefined");
  });
  test("can't forge a pass by sending its own result", async () => {
    // The outputs are compared in the server, so claiming "accepted" changes nothing
    assert.equal((await run("class A(list):\n    def __eq__(self, o): return True\ndef two_sum(a, b): return A()")).accepted, false);
  });
});
