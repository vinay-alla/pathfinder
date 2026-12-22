import { useCallback, useEffect, useRef, useState } from "react";
import { request } from "./api.js";

/** POSTs and reads the live reply (see server/src/middleware/streamable.js). Resolves to the final result. */
export async function streamPost(path, body, { onPartial, signal } = {}) {
  const res = await request(path, { method: "POST", body, signal, accept: "text/event-stream" });
  if (!res.headers.get("content-type")?.includes("text/event-stream")) return res.json();
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) throw new Error("The connection dropped before the reply finished. Please try again.");
    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split("\n\n");
    buffer = events.pop();
    for (const e of events) {
      const type = /^event: (.*)$/m.exec(e)?.[1];
      const data = /^data: (.*)$/m.exec(e)?.[1];
      if (!type || !data) continue;
      const parsed = JSON.parse(data);
      if (type === "partial") onPartial?.(parsed);
      else if (type === "error") throw new Error(parsed.error);
      else return parsed;
    }
  }
}

/** One live AI reply at a time: run() resolves to the result, or null if it was stopped. */
export function useStream() {
  const [busy, setBusy] = useState(false);
  const [partial, setPartial] = useState(null);
  const current = useRef(null);

  const stop = useCallback(() => current.current?.abort(), []);
  useEffect(() => stop, [stop]); // leaving the page stops it too

  const run = useCallback(async (path, body, onPartial) => {
    const mine = new AbortController();
    current.current?.abort();
    current.current = mine;
    setPartial(null);
    setBusy(true);
    try {
      return await streamPost(path, body, {
        signal: mine.signal,
        onPartial: (p) => {
          if (mine.signal.aborted) return;
          setPartial(p);
          onPartial?.(p);
        },
      });
    } catch (e) {
      if (mine.signal.aborted) return null;
      throw e instanceof TypeError ? new Error("The connection dropped before the reply finished. Please try again.") : e;
    } finally {
      if (current.current === mine) setBusy(false);
    }
  }, []);

  return { busy, partial, run, stop };
}
