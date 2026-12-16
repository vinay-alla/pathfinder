// Runs practice-problem JavaScript in an isolated worker: no DOM, no network (the server sends
// this file with a CSP of default-src 'none'), and the page kills it after the time limit.
//
// Limits: wall-clock time (enforced by the page, which terminates the worker), output size
// (results and logs are truncated), and memory: a browser can't cap a worker's heap, so we
// catch the engine's out-of-memory signals (RangeError for huge arrays/strings, stack overflow
// for runaway recursion) and report them as "Memory limit exceeded".
const MAX_OUTPUT = 2000;
const MAX_LOGS = 50;

function same(a, b) {
  if (a === b || (Number.isNaN(a) && Number.isNaN(b))) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => same(a[k], b[k]));
}
function show(v) {
  let s;
  try {
    s = JSON.stringify(v) ?? String(v);
  } catch {
    s = String(v);
  }
  return s.length > MAX_OUTPUT ? `${s.slice(0, MAX_OUTPUT)}… (${s.length.toLocaleString()} chars)` : s;
}
function describe(e) {
  if (e instanceof RangeError && /call stack|Invalid (array|string) length|allocation|memory/i.test(e.message))
    return `Memory limit exceeded (${e.message}). Check for runaway recursion or huge arrays.`;
  return `${e.name}: ${e.message}`;
}

self.onmessage = ({ data: { code, fn, tests } }) => {
  const logs = [];
  const log = (...a) => logs.length < MAX_LOGS && logs.push(a.map((x) => (typeof x === "string" ? x : show(x))).join(" ").slice(0, 500));
  self.console = { log, info: log, warn: log, error: log };
  let f;
  try {
    f = new Function(`"use strict";\n${code}\n;return typeof ${fn} === "function" ? ${fn} : undefined;`)();
  } catch (e) {
    return self.postMessage({ error: describe(e), logs });
  }
  if (!f) return self.postMessage({ error: `Define a function named ${fn}`, logs });
  const results = tests.map(({ args, expected, hidden, label }) => {
    const input = label || args.map(show).join(", ");
    const t0 = performance.now();
    try {
      const out = f(...structuredClone(args));
      return { input, expected: show(expected), output: show(out), pass: same(out, expected), hidden, ms: Math.round(performance.now() - t0) };
    } catch (e) {
      return { input, expected: show(expected), output: describe(e), pass: false, hidden, ms: Math.round(performance.now() - t0) };
    }
  });
  self.postMessage({ results, logs });
};
