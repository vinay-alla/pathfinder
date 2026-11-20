// Runs practice-problem code in an isolated worker: no DOM, no network (the server sends
// this file with a CSP of default-src 'none'), and the page kills it after a time limit.
function same(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => same(a[k], b[k]));
}
function show(v) {
  try {
    return JSON.stringify(v) ?? String(v);
  } catch {
    return String(v);
  }
}

self.onmessage = ({ data: { code, fn, tests } }) => {
  const logs = [];
  const log = (...a) => logs.length < 50 && logs.push(a.map((x) => (typeof x === "string" ? x : show(x))).join(" "));
  self.console = { log, info: log, warn: log, error: log };
  let f;
  try {
    f = new Function(`"use strict";\n${code}\n;return typeof ${fn} === "function" ? ${fn} : undefined;`)();
  } catch (e) {
    return self.postMessage({ error: `${e.name}: ${e.message}`, logs });
  }
  if (!f) return self.postMessage({ error: `Define a function named ${fn}`, logs });
  const results = tests.map(({ args, expected }) => {
    const input = args.map(show).join(", ");
    try {
      const out = f(...structuredClone(args));
      return { input, expected: show(expected), output: show(out), pass: same(out, expected) };
    } catch (e) {
      return { input, expected: show(expected), output: `${e.name}: ${e.message}`, pass: false };
    }
  });
  self.postMessage({ results, logs });
};
