// Runs practice code against test cases in a sandboxed Web Worker.
// JavaScript gets a fresh worker per run. Python keeps one Pyodide worker warm (loading it takes
// a few seconds), and the time limit only starts once Python is ready.
export const TIME_LIMIT_MS = { javascript: 4000, python: 10000 };

function spawn(url) {
  return new Worker(url);
}

let python = null; // { worker, ready: Promise<void> }
function pythonWorker() {
  if (!python) {
    const worker = spawn("/python-runner.worker.js");
    const ready = new Promise((resolve, reject) => {
      const onMsg = ({ data }) => {
        if (data.ready) resolve();
        else if (data.error) reject(new Error(data.error));
        else return;
        worker.removeEventListener("message", onMsg);
      };
      worker.addEventListener("message", onMsg);
      worker.addEventListener("error", (e) => reject(new Error(e.message || "Couldn't start Python")), { once: true });
    });
    python = { worker, ready };
    ready.catch(() => discardPython());
  }
  return python;
}
function discardPython() {
  python?.worker.terminate();
  python = null;
}

/** The worker once Python has loaded, or null if it couldn't. */
function readyPython() {
  const { worker, ready } = pythonWorker();
  return ready.then(() => worker, () => null);
}

/** Starts loading Python in the background (call when the user picks Python). */
export function preloadPython() {
  pythonWorker();
}

/**
 * @param {{ code: string, fn: string, tests: object[], language?: "javascript" | "python", timeoutMs?: number }} opts
 * @returns {Promise<{ results?: object[], logs: string[], error?: string }>}
 */
export async function runTests({ code, fn, tests, language = "javascript", timeoutMs }) {
  const limit = timeoutMs ?? TIME_LIMIT_MS[language];
  let worker;
  if (language === "python") {
    // It's a large download from a CDN, so one failure gets a second try
    worker = (await readyPython()) || (await readyPython());
    if (!worker) return { error: "Couldn't download Python. Check your connection and try again.", logs: [] };
  } else {
    worker = spawn("/code-runner.worker.js");
  }
  const done = (keep) => {
    if (language === "python") {
      if (!keep) discardPython();
    } else worker.terminate();
  };

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      cleanup();
      done(false);
      resolve({ error: `Time limit exceeded (${limit / 1000}s). Check for an infinite loop or a slower-than-needed algorithm.`, logs: [] });
    }, limit);
    const onMessage = ({ data }) => {
      cleanup();
      done(!data.discard);
      resolve(data);
    };
    const onError = (e) => {
      cleanup();
      done(false);
      resolve({ error: e.message || "Your code crashed", logs: [] });
    };
    function cleanup() {
      clearTimeout(timer);
      worker.removeEventListener("message", onMessage);
      worker.removeEventListener("error", onError);
    }
    worker.addEventListener("message", onMessage);
    worker.addEventListener("error", onError);
    worker.postMessage({ code, fn, tests });
  });
}
