/* global importScripts, loadPyodide */
// Runs practice-problem Python with Pyodide (CPython compiled to WebAssembly) in an isolated
// worker. The server sends this file with a CSP that only allows the pinned Pyodide CDN.
//
// Limits: wall-clock time is enforced by the page (it terminates the worker and starts a fresh
// one). Memory: MemoryError / RecursionError are reported as "Memory limit exceeded", and if the
// WebAssembly heap grows past MAX_HEAP the run fails and the page discards this worker.
const PYODIDE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
const MAX_HEAP = 512 * 1024 * 1024;
const MAX_OUTPUT = 2000;
const MAX_LOGS = 50;

importScripts(PYODIDE + "pyodide.js");
const ready = loadPyodide({ indexURL: PYODIDE }).then(
  (py) => {
    self.postMessage({ ready: true });
    return py;
  },
  (err) => {
    self.postMessage({ error: `Couldn't load Python: ${err.message}` });
    throw err;
  }
);

function same(a, b) {
  if (a === b || (Number.isNaN(a) && Number.isNaN(b))) return true;
  if (typeof a === "bigint" || typeof b === "bigint") return typeof a !== "object" && typeof b !== "object" && BigInt(a) === BigInt(b);
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => same(a[k], b[k]));
}
function show(v) {
  let s;
  try {
    s = JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? Number(x) : x)) ?? String(v);
  } catch {
    s = String(v);
  }
  return s.length > MAX_OUTPUT ? `${s.slice(0, MAX_OUTPUT)}… (${s.length.toLocaleString()} chars)` : s;
}
/** Last line of a Python traceback, e.g. "ZeroDivisionError: division by zero". */
function describe(e) {
  const line = String(e.message || e).trim().split("\n").filter(Boolean).pop() || "Error";
  if (/^(MemoryError|RecursionError)/.test(line)) return `Memory limit exceeded (${line}). Check for runaway recursion or huge lists.`;
  return line;
}
const toJs = (v) => (v && typeof v.toJs === "function" ? v.toJs({ dict_converter: Object.fromEntries, create_pyproxies: false }) : v);

self.onmessage = async ({ data: { code, fn, tests } }) => {
  const py = await ready;
  const logs = [];
  const log = (s) => logs.length < MAX_LOGS && logs.push(String(s).slice(0, 500));
  py.setStdout({ batched: log });
  py.setStderr({ batched: log });
  const heap = () => py._module.HEAP8.length;

  const ns = py.globals.get("dict")();
  let f;
  try {
    py.runPython(code, { globals: ns });
    f = ns.get(fn);
  } catch (e) {
    ns.destroy();
    return self.postMessage({ error: describe(e), logs });
  }
  if (!f || typeof f !== "function") {
    ns.destroy();
    return self.postMessage({ error: `Define a function named ${fn}`, logs });
  }
  const results = [];
  for (const { args, expected, hidden, label } of tests) {
    const input = label || args.map(show).join(", ");
    const t0 = performance.now();
    const pyArgs = args.map((a) => py.toPy(structuredClone(a)));
    try {
      const raw = f(...pyArgs);
      const out = toJs(raw);
      raw?.destroy?.();
      results.push({ input, expected: show(expected), output: show(out), pass: same(out, expected), hidden, ms: Math.round(performance.now() - t0) });
    } catch (e) {
      results.push({ input, expected: show(expected), output: describe(e), pass: false, hidden, ms: Math.round(performance.now() - t0) });
    } finally {
      pyArgs.forEach((a) => a?.destroy?.());
    }
    if (heap() > MAX_HEAP) {
      f.destroy();
      ns.destroy();
      return self.postMessage({ error: `Memory limit exceeded (over ${MAX_HEAP / 1024 / 1024} MB).`, logs, discard: true });
    }
  }
  f.destroy();
  ns.destroy();
  self.postMessage({ results, logs });
};
