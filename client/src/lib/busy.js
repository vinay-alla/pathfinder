import { useSyncExternalStore } from "react";

// When the server is full it says so, and api.js waits and asks again. This lets the page say that
// it's happening, once, however many requests are waiting.
let waiting = 0;
const watchers = new Set();
const change = (by) => {
  waiting += by;
  watchers.forEach((w) => w());
};

export const MAX_TRIES = 6;

/** Waits before the next try: what the server asked for, spread out so that everyone doesn't return at once. */
export async function waitForServer(res, tries, signal) {
  const asked = Math.min(10, Math.max(1, Number(res.headers.get("retry-after")) || 2));
  change(1);
  try {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, asked * 1000 * (0.5 + Math.random()) * (1 + tries / 4));
      signal?.addEventListener("abort", () => (clearTimeout(timer), reject(signal.reason)), { once: true });
    });
  } finally {
    change(-1);
  }
}

const subscribe = (fn) => {
  watchers.add(fn);
  return () => watchers.delete(fn);
};
export const useBusy = () => useSyncExternalStore(subscribe, () => waiting > 0);
