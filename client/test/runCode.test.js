import { afterEach, beforeEach, expect, test, vi } from "vitest";

// A worker that fails to load Python `failures` times before it works
let failures, started;
class FakeWorker extends EventTarget {
  constructor() {
    super();
    const fails = started++ < failures;
    queueMicrotask(() =>
      fails
        ? this.dispatchEvent(Object.assign(new Event("error"), { message: "Uncaught NetworkError: Failed to execute 'importScripts'" }))
        : this.dispatchEvent(new MessageEvent("message", { data: { ready: true } }))
    );
  }
  postMessage() {
    queueMicrotask(() => this.dispatchEvent(new MessageEvent("message", { data: { results: [{ pass: true }], logs: [] } })));
  }
  terminate() {}
}
const run = async () => (await import("../src/lib/runCode.js")).runTests({ code: "", fn: "f", tests: [], language: "python" });

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("Worker", FakeWorker);
  started = 0;
});
afterEach(() => vi.unstubAllGlobals());

test("Python: one failed download is tried again without bothering the student", async () => {
  failures = 1;
  expect((await run()).results).toHaveLength(1);
  expect(started).toBe(2);
});

test("Python: if it can't be downloaded, says so in plain words, and the next try starts afresh", async () => {
  failures = 2;
  expect((await run()).error).toBe("Couldn't download Python. Check your connection and try again.");
  expect((await run()).results).toHaveLength(1);
});
