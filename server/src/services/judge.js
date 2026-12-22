import { fork } from "node:child_process";
import path from "node:path";
import { Worker } from "node:worker_threads";
import Module, { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { same } from "./judge.compare.js";

// Practice problems with every test case, exported from client/src/lib/problemBank.js
export const PROBLEMS = createRequire(import.meta.url)("../data/problems.json");

const PYTHON = fileURLToPath(new URL("./judge.python.mjs", import.meta.url));
const PYODIDE = path.dirname(fileURLToPath(import.meta.resolve("pyodide")));
const PERMISSION = process.allowedNodeEnvironmentFlags.has("--permission") ? "--permission" : "--experimental-permission";
// Needs Node 22.15 or later for the whole lock-down; without it Python isn't scored
export const pythonOn = () => process.env.PYTHON_JUDGE !== "off" && typeof Module.registerHooks === "function";

const TIME_MS = 3000;
const MAX_WAITING = 20;

// One submission at a time per language: the free server has a fraction of a CPU to share, and a
// slow Python start shouldn't hold up JavaScript
function queue() {
  let running = false;
  const waiting = [];
  return async (job) => {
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
  };
}
const inTurn = queue();
const pythonTurn = queue();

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

// Loading Python takes a second or two on a normal machine and far longer on a small free server,
// so it has its own allowance and the student's time only starts once Python is ready.
const PY_LOAD_MS = 90_000;
const PY_RUN_MS = 20_000;

// twoSum -> two_sum, the same as client/src/lib/problemBank.js
export const pyName = (fn) => fn.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();

/** Re-runs a Python submission against every test case, in a separate locked-down process. */
export function judgePython(problemId, code, { runMs = PY_RUN_MS } = {}) {
  const { tests } = PROBLEMS[problemId];
  const fn = pyName(PROBLEMS[problemId].fn);
  return pythonTurn(
    () =>
      new Promise((resolve) => {
        const child = fork(PYTHON, {
          env: {},
          execArgv: [PERMISSION, `--allow-fs-read=${PYTHON}`, `--allow-fs-read=${PYODIDE}${path.sep}*`, "--max-old-space-size=96", "--no-warnings"],
          stdio: ["ignore", "ignore", "ignore", "ipc"],
        });
        let timer;
        const finish = (r) => {
          clearTimeout(timer);
          child.removeAllListeners();
          child.on("error", () => {});
          child.kill("SIGKILL");
          resolve({ passed: 0, total: tests.length, accepted: false, error: "", ...r });
        };
        timer = setTimeout(() => finish({ failed: true, error: "Python took too long to start" }), PY_LOAD_MS);
        child.once("error", () => finish({ failed: true, error: "The code couldn't be checked" }));
        let started = false;
        child.once("exit", () => finish(started ? { error: "The code crashed or ran out of memory" } : { failed: true, error: "The code couldn't be checked" }));
        child.on("message", (m) => {
          if (m?.ready && !started) {
            started = true;
            clearTimeout(timer);
            timer = setTimeout(() => finish({ error: "Time limit exceeded" }), runMs);
            return child.send({ code, fn, args: tests.map((t) => t.args) });
          }
          if (!Array.isArray(m?.outputs)) return finish({ error: String(m?.error || "The code couldn't be checked") });
          const passed = tests.filter((t, i) => same(parse(m.outputs[i]), t.expected)).length;
          finish({ passed, accepted: passed === tests.length, error: passed === tests.length ? "" : "Wrong answer" });
        });
      })
  );
}
function parse(text) {
  try {
    return JSON.parse(text).v;
  } catch {
    return undefined;
  }
}
