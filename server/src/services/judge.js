import { Worker } from "node:worker_threads";
import { createRequire } from "node:module";

// Practice problems with every test case, exported from client/src/lib/problemBank.js
export const PROBLEMS = createRequire(import.meta.url)("../data/problems.json");

const TIME_MS = 3000;
const MAX_WAITING = 20;
let running = false;
const waiting = [];

// One submission at a time: the free server has a fraction of a CPU to share
async function inTurn(job) {
  if (running) {
    if (waiting.length >= MAX_WAITING) return { busy: true };
    await new Promise((r) => waiting.push(r));
  }
  running = true;
  try {
    return await job();
  } finally {
    running = false;
    waiting.shift()?.();
  }
}

/** Re-runs a JavaScript submission against every test case. */
export function judge(problemId, code) {
  const { fn, tests } = PROBLEMS[problemId];
  return inTurn(
    () =>
      new Promise((resolve) => {
        const worker = new Worker(new URL("./judge.worker.js", import.meta.url), { workerData: { code, fn, tests, timeMs: TIME_MS }, env: {} });
        const finish = (r) => {
          clearTimeout(timer);
          worker.terminate();
          resolve(r);
        };
        // Start-up counts too, so allow a little more than the code itself gets
        const timer = setTimeout(() => finish({ accepted: false, error: "Time limit exceeded" }), TIME_MS + 5000);
        worker.once("message", (r) => finish(/interrupted/i.test(r.error) ? { ...r, error: "Time limit exceeded" } : r));
        worker.once("error", () => finish({ accepted: false, error: "The code couldn't be checked" }));
      })
  );
}
