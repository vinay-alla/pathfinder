// Runs one Python submission in Pyodide (CPython compiled to WebAssembly).
//
// Pyodide lets Python reach the JavaScript around it, so unlike the QuickJS judge the engine isn't
// the wall. This file is: judge.js starts it as its own process, with an empty environment (no
// secrets), Node's permission model (no files beyond Pyodide's own, no child processes, workers or
// add-ons), and a deadline after which it's killed. Below, networking and Node's globals are also
// taken away before any of the student's code runs. The expected answers never come in here: the
// outputs go back to judge.js, which compares them.
import { constants } from "node:fs";
import net from "node:net";
import tls from "node:tls";
import dns from "node:dns";
import dgram from "node:dgram";
import Module from "node:module";
import { loadPyodide } from "pyodide";

const send = process.send.bind(process);
const exit = process.exit.bind(process);
const { stringify } = JSON;

// Pyodide asks for these numbers through an internal door that the permission model keeps shut
process.binding = () => ({ fs: { ...constants } });

// No more than 256 MB, whatever the code tries to build
const MAX_PAGES = 4096;
const RealMemory = WebAssembly.Memory;
WebAssembly.Memory = function Memory(d) {
  return new RealMemory({ ...d, maximum: Math.min(d.maximum ?? MAX_PAGES, MAX_PAGES) });
};

const py = await loadPyodide({ jsglobals: Object.create(null) });
py.setStdout({ batched() {} });
py.setStderr({ batched() {} });

const { code, fn, args } = await new Promise((r) => {
  process.once("message", r);
  send({ ready: true });
});

const no = () => {
  throw new Error("Not available here");
};
for (const [o, keys] of [
  [net.Socket.prototype, ["connect"]],
  [net.Server.prototype, ["listen"]],
  [net, ["connect", "createConnection", "createServer"]],
  [tls, ["connect"]],
  [dgram.Socket.prototype, ["bind", "send", "connect"]],
  [dgram, ["createSocket"]],
  [dns, ["lookup", "resolve", "resolve4", "resolve6", "resolveTxt"]],
  [dns.promises, ["lookup", "resolve", "resolve4", "resolve6", "resolveTxt"]],
])
  for (const k of keys) o[k] = no;
// It could otherwise signal other processes, the server included
for (const k of ["kill", "_kill", "_debugProcess", "abort", "dlopen", "getBuiltinModule", "binding", "_linkedBinding", "chdir"]) if (k in process) process[k] = no;
Module.syncBuiltinESMExports();
Module.registerHooks?.({ resolve: no, load: no });
for (const k of ["process", "require", "module", "fetch", "WebSocket", "EventSource", "XMLHttpRequest", "Worker", "Buffer", "navigator"]) Object.defineProperty(globalThis, k, { value: undefined, configurable: false, writable: false });

const plain = (_k, v) => (typeof v === "bigint" ? Number(v) : v === undefined ? null : v);
const toJs = (v) => (v && typeof v.toJs === "function" ? v.toJs({ dict_converter: Object.fromEntries, create_pyproxies: false }) : v);
const lastLine = (e) => String(e?.message || e).trim().split("\n").filter(Boolean).pop()?.slice(0, 200) || "Error";

const done = (m) => send(m, () => exit(0));
try {
  const ns = py.globals.get("dict")();
  py.runPython("import sys\nfor m in ('js', 'pyodide_js', 'pyodide.code', 'pyodide.http', 'micropip'):\n    sys.modules[m] = None\ndel sys, m");
  py.runPython(code, { globals: ns });
  const f = ns.get(fn);
  if (typeof f !== "function") done({ error: `Define a function named ${fn}` });
  else {
    const outputs = [];
    for (const a of args) outputs.push(stringify({ v: toJs(f(...a.map((x) => py.toPy(x)))) }, plain));
    done({ outputs });
  }
} catch (e) {
  done({ error: lastLine(e) });
}
