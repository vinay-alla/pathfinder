// Runs one JavaScript submission inside QuickJS (a JavaScript engine compiled to WebAssembly), so
// the student's code never touches Node: no files, network, timers or process, and hard limits on
// memory, stack and time. This file itself runs in a worker thread that the server can kill.
import { parentPort, workerData } from "node:worker_threads";
import { getQuickJS, shouldInterruptAfterDeadline } from "quickjs-emscripten";

const { code, fn, tests, timeMs } = workerData;

const QuickJS = await getQuickJS();
const runtime = QuickJS.newRuntime();
runtime.setMemoryLimit(64 * 1024 * 1024);
runtime.setMaxStackSize(1024 * 1024);
runtime.setInterruptHandler(shouldInterruptAfterDeadline(Date.now() + timeMs));
const vm = runtime.newContext();

function evaluate(source) {
  const r = vm.evalCode(source);
  if (r.error) {
    const e = vm.dump(r.error);
    r.error.dispose();
    return { error: e?.message ? `${e.name}: ${e.message}` : String(e) };
  }
  const value = vm.dump(r.value);
  r.value.dispose();
  return { value };
}

let passed = 0;
// The student's function is captured once, in its own scope
let outcome = evaluate(`"use strict"; globalThis.console = { log() {}, info() {}, warn() {}, error() {} }; globalThis.__f = (() => { ${code}\n; return typeof ${fn} === "function" ? ${fn} : null; })(); typeof __f === "function"`);
if (!outcome.error && outcome.value !== true) outcome = { error: `Define a function named ${fn}` };
if (!outcome.error)
  for (const t of tests) {
    // Each result leaves the sandbox as JSON and is compared out here, where the code can't reach
    const r = evaluate(`JSON.stringify({ v: __f(...JSON.parse(${JSON.stringify(JSON.stringify(t.args))})) })`);
    if (r.error) {
      outcome = r;
      break;
    }
    if (!same(safeParse(r.value), t.expected)) {
      outcome = { error: "Wrong answer" };
      break;
    }
    passed++;
  }

function safeParse(text) {
  try {
    return JSON.parse(text).v;
  } catch {
    return undefined;
  }
}
function same(a, b) {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => Object.hasOwn(b, k) && same(a[k], b[k]));
}

parentPort.postMessage({ accepted: passed === tests.length, passed, total: tests.length, error: outcome.error || "" });
