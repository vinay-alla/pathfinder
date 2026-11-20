// Runs JavaScript practice code against test cases in a sandboxed Web Worker.
export function runTests({ code, fn, tests, timeoutMs = 3000 }) {
  return new Promise((resolve) => {
    const worker = new Worker("/code-runner.worker.js");
    const timer = setTimeout(() => {
      worker.terminate();
      resolve({ error: `Time limit exceeded (${timeoutMs / 1000}s). Check for an infinite loop.`, logs: [] });
    }, timeoutMs);
    worker.onmessage = ({ data }) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(data);
    };
    worker.onerror = (e) => {
      clearTimeout(timer);
      worker.terminate();
      resolve({ error: e.message || "Your code crashed", logs: [] });
    };
    worker.postMessage({ code, fn, tests });
  });
}
